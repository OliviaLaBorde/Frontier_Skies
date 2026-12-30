import './facilityPanel.css'
import { catalogue, type Part } from './parts'
import { container, linkRange, nearestGate, role } from './facilities'
import { bearing, degreesText, distanceText, type Journal } from '../living/journal'
import type { Climate } from '../living/climate'
import type { Aircraft } from '../flight/aircraft'
import type { Explorer } from '../sim/explorer'
import type { navigation } from '../living/navigation'

const clock = (hour: number) => new Date(Math.round(hour * 60) * 60000).toISOString().slice(11, 16)
export function facilityPanel(
  p: Explorer,
  a: Aircraft,
  book: Journal,
  c: Climate,
  atlas: ReturnType<typeof navigation>,
  remote: (origin: Part) => string,
  release: (resume: boolean) => void,
) {
  const dialog = document.createElement('dialog')
  dialog.id = 'facility'
  dialog.setAttribute('aria-labelledby', 'facility-name')
  document.body.append(dialog)
  function close(resume = true) {
    dialog.close()
    release(resume)
  }
  function map() {
    close(false)
    atlas.open()
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  dialog.onkeydown = (e) => {
    e.stopPropagation()
    if (e.code === 'Escape' || (e.code === 'KeyE' && !(e.target instanceof HTMLInputElement))) {
      e.preventDefault()
      if (!e.repeat) close()
    }
  }
  const get = (id: string) => dialog.querySelector<HTMLElement>('#' + id)!
  function action(parent: HTMLElement, title: string, fn: () => void, id = '') {
    const b = document.createElement('button')
    b.textContent = title
    b.onclick = fn
    if (id) b.id = id
    parent.append(b)
    return b
  }
  function show(part: Part) {
    const mode = role(part)
    const forecast = mode === 'weather'
    const title = catalogue.find(([k]) => k === part.kind)![1]
    dialog.innerHTML = `<div class="station-head"><div><small>${p.structures.mine?.keel ? 'AETHER' : 'KESTREL'}　/　${mode === 'storage' ? 'CARGO' : mode === 'bed' ? 'QUARTERS' : forecast ? 'METEOROLOGY' : 'OPERATIONS'}</small><h1 id="facility-name">${title}</h1></div><button id="station-close">Return　<kbd>Esc</kbd></button></div>
    <div id="station-main"></div>
    <div class="station-foot"><span id="station-status"></span><span>${Math.round(part.x)} X　 ${Math.round(part.z)} Z　 /　 ${Math.round(part.y)} m ASL</span></div>`
    get('station-close').onclick = () => close()
    const main = get('station-main')
    if (mode === 'bed') {
      main.innerHTML = `<div class="rest-sky"><small>LOCAL TIME</small><strong>${clock(c.hour)}</strong>${c.reading}</div>
        <p>Choose when to wake. Time and weather advance while you rest.</p>
        <div id="wake-options"></div><div class="station-actions" id="wake-confirm"></div>`
      const options = get('wake-options'),
        confirm = get('wake-confirm')
      let duration = 0
      const wake = action(
        confirm,
        'Rest',
        () => {
          c.rest(duration)
          book.rest(c.hour)
          close()
          a.signal('Awake · ' + clock(c.hour))
        },
        'sleep-now',
      )
      const choices: [string, number][] = [
        ['Short rest', 1],
        ['Full rest', 8],
        ['Sunrise', (30 - c.hour) % 24 || 24],
        ['Sunset', (42 - c.hour) % 24 || 24],
      ]
      for (const [label, h] of choices) {
        const b = action(options, label, () => {
          duration = h
          for (const btn of options.children) btn.setAttribute('aria-pressed', String(btn === b))
          wake.textContent = 'Rest until ' + clock(c.hour + h) + (c.hour + h >= 24 ? ' tomorrow' : '')
        })
        const time = document.createElement('strong')
        time.textContent = clock(c.hour + h)
        b.append(time)
        if (label === 'Full rest') b.click()
      }
    } else if (mode === 'storage') {
      main.innerHTML = `<p>Move a case or mineral sample by selecting it. Named cases are labels for your own cargo.</p>
        <div class="lockers"><div><small>TRAIL PACK</small><div id="pack-list"></div></div>
        <div><small>IN STORAGE</small><div id="box-list"></div></div></div>
        <form id="cargo-form"><input id="cargo-name" aria-label="Case label" maxlength="48" autocomplete="off" placeholder="Case label"><button>Add to pack</button></form>`
      const pack = get('pack-list'),
        box = get('box-list')
      function list() {
        pack.replaceChildren()
        box.replaceChildren()
        for (const bag of book.cargo.values()) {
          const owner = container(bag, p.structures)
          if (owner && owner !== part.id) continue
          const row = document.createElement('div')
          row.className = 'cargo-row'
          const sample = bag.id.startsWith('sample:')
          const move = action(row, (sample ? '◆  ' : '▤  ') + bag.name, () => {
            book.transfer(bag.id, owner ? undefined : part.id)
            list()
          })
          move.title = owner ? 'Return to pack' : 'Stow here'
          if (!sample && !owner) {
            const remove = action(row, '×', () => {
              if (remove.textContent === '×') {
                remove.textContent = 'Discard?'
                return
              }
              book.unpack(bag.id)
              list()
            })
            remove.title = 'Discard label'
            remove.onblur = () => (remove.textContent = '×')
          }
          const parent = owner ? box : pack
          parent.append(row)
        }
        if (!pack.childElementCount) pack.textContent = 'Pack empty'
        if (!box.childElementCount) box.textContent = 'Storage empty'
      }
      const name = get('cargo-name') as HTMLInputElement
      get('cargo-form').onsubmit = (e) => {
        e.preventDefault()
        if (book.pack(name.value)) {
          name.value = ''
          name.blur()
          list()
        }
      }
      list()
    } else {
      const range = bearing(part, a)
      const stats = forecast
        ? [
            ['Wind speed', c.wind.toFixed(1) + ' m/s'],
            ['Cloud cover', Math.round(c.cloud * 100) + '%'],
            ['Rain intensity', Math.round(c.rain * 100) + '%'],
            ['Next front', c.mode === 'Auto' ? c.outlook : 'Fixed · ' + c.mode],
          ]
        : [
            ['Peregrine', distanceText(range.distance) + '  /  ' + degreesText(range.degrees)],
            ['Sites visited', book.visited.size + ' of ' + book.sites.length],
            ['Mineral samples', book.samples.size + ' of ' + book.sites.length],
            ['Local weather', c.reading],
          ]
      const heading = forecast ? Math.round(c.bearing) : Math.round(range.degrees)
      main.innerHTML = `<div class="station-data">
        <div><div class="azimuth"><span style="transform:rotate(${heading}deg)">↑</span></div>
        <small>${forecast ? 'WIND VECTOR' : 'TO AIRCRAFT'}　${degreesText(heading)}</small></div>
        <div><small>LOCAL TIME　 /　 ${clock(c.hour)}</small><strong>${forecast ? c.weather : 'Field network'}</strong>
        ${stats.map(([label, value]) => '<div class="station-row"><span>' + label + '</span><b>' + value + '</b></div>').join('')}</div></div>
        <p id="station-line"></p><div class="station-actions" id="station-links"></div>`
      const links = get('station-links'),
        line = get('station-line')
      line.textContent = book.pin
        ? 'Waypoint  /  ' + book.pin.label + '　' + distanceText(bearing(part, book.pin).distance)
        : 'No active waypoint'
      action(links, 'Field atlas', map, 'station-map')
      if (!forecast) {
        action(
          links,
          'Locate aircraft',
          () => {
            book.mark({ x: a.x, z: a.z, label: 'Peregrine' })
            map()
          },
          'station-locate',
        )
        const button = action(
          links,
          'Hangar control',
          () => {
            line.textContent = remote(part)
            refresh()
          },
          'station-gate',
        )
        function refresh() {
          const door = nearestGate(p.structures, part)
          button.disabled = !door
          button.textContent = door
            ? (door.active ? 'Close' : 'Open') + ' hangar · ' + distanceText(bearing(part, door).distance)
            : 'No gate within ' + linkRange + ' m'
        }
        refresh()
      }
    }
    dialog.showModal()
    update()
  }
  function update() {
    if (!dialog.open) return
    const status = get('station-status')
    if (status.textContent !== book.storage) status.textContent = book.storage
  }
  return { show, update }
}
