import './manager.css'
import template from './manager.html?raw'
import {
  controls,
  defaults,
  district,
  recipe,
  seedCharacters,
  seedLimit,
  types,
  type Recipe,
} from '../world/recipe'
import { address, countOutposts, managed, terrainName, terrainURL, type Card } from './definition'
import { create, duplicate, library, parts, recent, remove, restartWorld, snapshot, update } from './catalog'
import { exportFile, importFile } from './archive'
import type { Session } from './session'
import { previews } from './preview'
import type { Region } from '../world/field'

type Shelf = 'worlds' | 'backups' | 'archive'
const when = (t: number) =>
  t
    ? new Date(t).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'No play history'
const randomSeed = () => String(crypto.getRandomValues(new Uint32Array(1))[0])
const desc = (c: Card) => terrainName(c.terrain) + ' · ' + c.terrain.seed
const notice = 'Saved in this browser. Export a world file to move your edits to another device or site.'
const quota = 'Storage full. Nothing was replaced. Export your saves before freeing space.'
function failure(e: unknown) {
  if (e instanceof DOMException && e.name === 'QuotaExceededError') return quota
  return e instanceof Error ? e.message : 'Storage unavailable.'
}
export function manager(current: Card, base: Region, session: Session, warning?: string) {
  const { status } = session
  let capture = false
  const recovery =
    'The previous save may have been interrupted. Loaded the last committed edits. Check Backups to restore a separate copy.'
  if (session.recovery) warning ??= recovery
  const dialog = document.createElement('dialog')
  dialog.id = 'worlds'
  dialog.setAttribute('aria-labelledby', 'wm-title')
  dialog.innerHTML = template
  document.body.append(dialog)
  const el = <T extends HTMLElement = HTMLElement>(id: string) => dialog.querySelector<T>('#wm-' + id)!
  const button = (id: string) => el<HTMLButtonElement>(id)
  const field = (id: string) => el<HTMLInputElement>(id)
  const launch = document.querySelector<HTMLButtonElement>('#continue-world')!
  const preview = previews(dialog, current, base)
  const cardList = el('cards'),
    saves = el('saves'),
    form = el<HTMLFormElement>('create'),
    review = el<HTMLFormElement>('review')
  const edit = field('edit')
  const urls: string[] = []
  let shelf: Shelf = 'worlds',
    active = current,
    cards: Card[] = [],
    selected = 0,
    busy = false,
    visited = false
  let confirm: ((name: string) => Promise<void>) | undefined
  function say(s = notice, error = false) {
    el('message').textContent = s
    el('message').classList.toggle('error', error)
  }
  function savingState() {
    const s = status()
    const label = el('status')
    label.textContent = session.canRetry()
      ? 'Unsaved edits'
      : s
        ? s.startsWith('Finishing')
          ? 'Saving…'
          : 'Session only'
        : session.warning
          ? 'Backup failed'
          : 'Saved locally'
    label.classList.toggle('error', !!s || !!session.warning)
    button('retry').hidden = !session.canRetry()
  }
  window.addEventListener('frontier-status', savingState)
  savingState()
  button('retry').onclick = () => {
    session.retrySaves()
    say('Retrying pending edits…')
    function done() {
      if (status().startsWith('Finishing')) return
      window.removeEventListener('frontier-status', done)
      say(status() || 'All pending edits saved locally.', !!status())
    }
    window.addEventListener('frontier-status', done)
    done()
  }
  function safe() {
    const problem = status()
    if (problem) throw Error(problem)
  }
  async function run(action: () => Promise<void>) {
    if (busy) return
    busy = true
    el('session').inert = true
    el('side').inert = true
    el('tools').inert = true
    try {
      await action()
    } catch (e) {
      say(failure(e), true)
    } finally {
      busy = false
      el('session').inert = el('side').inert = el('tools').inert = false
    }
  }
  function visit() {
    if (visited) return
    visited = true
    if (!current.photo && !session.recovery && !status()) capture = true
    current.played = Date.now()
    update(current, { played: current.played }).catch((e) => {
      warning = failure(e)
    })
  }
  function showLast() {
    launch.hidden = true
    recent()
      .then((last) => {
        if (!last || visited) return
        if (last.id === current.id) {
          document.querySelector('#play span')!.textContent = 'Continue'
          return
        }
        launch.hidden = false
        launch.textContent = 'Continue · ' + last.name
        launch.title = desc(last)
        launch.onclick = () => travel(last)
      })
      .catch(() => {})
  }
  function travel(c: Card) {
    if (status().startsWith('Session only') && c.id !== current.id) {
      if (!window.confirm('Some changes could not be saved. Leave this session and open the selected world?'))
        return
    } else if (status() && c.id !== current.id) {
      if (!dialog.open) show()
      say(status(), true)
      return
    }
    if (c.id === current.id) {
      dialog.close()
      document.body.classList.remove('settings')
      document.getElementById('play')!.click()
      return
    }
    const next = address(c, new URL(location.href))
    next.searchParams.set('visit', '1')
    location.assign(next)
  }
  showLast()
  function playing() {
    launch.hidden = true
    visit()
  }
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) playing()
  })
  document.getElementById('game')!.addEventListener('mousedown', playing, { once: true })
  document.getElementById('play')!.addEventListener('click', playing, { once: true })
  const url = new URL(location.href)
  if (!warning && (url.searchParams.has('slot') || url.searchParams.has('visit'))) playing()
  if (url.searchParams.has('visit')) {
    url.searchParams.delete('visit')
    history.replaceState(null, '', url)
  }
  function page(title: string, target: HTMLElement) {
    el('title').textContent = title
    for (const section of [saves, form, review]) section.hidden = section !== target
    el('tools').hidden = target !== saves
    el('session').hidden = el('landscape').hidden = button('view').hidden = true
    target.scrollTop = 0
    selected++
    say()
  }
  function release() {
    for (const url of urls.splice(0)) URL.revokeObjectURL(url)
  }
  function thumbnail(row: HTMLElement, c: Card) {
    const image = c.photo ?? c.preview
    if (!image) return
    const icon = row.querySelector('.wm-thumb')
    if (!icon) return
    const img = new Image()
    img.alt = ''
    if (c.photo) img.className = 'photo'
    img.src = URL.createObjectURL(image)
    urls.push(img.src)
    icon.replaceWith(img)
  }
  function displayPhoto(c: Card) {
    const image = el<HTMLImageElement>('photo')
    image.removeAttribute('src')
    el('landscape').hidden = button('view').hidden = !c.photo
    if (c.photo) {
      image.src = URL.createObjectURL(c.photo)
      urls.push(image.src)
      button('view').textContent = 'Terrain map'
    }
  }
  button('view').onclick = () => {
    const photo = el('landscape')
    photo.hidden = !photo.hidden
    button('view').textContent = photo.hidden ? 'Last view' : 'Terrain map'
  }
  function select(c: Card) {
    field('include').checked = false
    displayPhoto(c)
    el('session').hidden = c.id !== current.id
    button('rolling').ariaPressed = String(!!current.rolling)
    button('remember').ariaPressed = String(!!current.stop)
    button('remember').querySelector('strong')!.textContent = current.stop
      ? 'Clear return point'
      : 'Resume here'
    button('remember').querySelector('span')!.textContent = current.stop
      ? 'Saved for next visit'
      : 'View, time and parked ship'
    active = c
    const token = ++selected
    const row = Array.from(cardList.querySelectorAll('button')).find((b) => b.dataset.id === c.id)
    for (const b of cardList.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === row))
    el('detail').hidden = false
    el('name').textContent = c.name
    el('name').title = c.name
    button('clone').hidden = c.terrain.version === 1
    button('clone').title = 'Start an independent world with these terrain settings'
    el('meta').textContent = desc(c)
    const open = button('open')
    open.disabled = false
    open.textContent = c.backup
      ? 'Restore as new world'
      : c.archived
        ? 'Return to My Worlds'
        : c.id === current.id
          ? 'Resume current world'
          : 'Explore world →'
    button('archive').hidden = !managed(c) || !!c.backup || !!c.archived || c.id === current.id
    button('remove').hidden = !(c.backup || c.archived) || c.id === current.id
    button('restart').hidden = c.id !== current.id
    button('backup').hidden = !!c.backup || !!c.archived
    button('save-as').hidden = !!c.backup || !!c.archived
    button('rename').hidden = !!c.backup
    say(
      c.backup
        ? 'Restoring creates a separate playable copy. Your original and backup will stay intact.'
        : notice,
    )
    const key = c.backup ? 'Backed up' : 'Last played'
    parts(c)
      .then((list) => {
        if (token !== selected) return
        const n = countOutposts(list)
        const s =
          n +
          ' outpost' +
          (n === 1 ? '' : 's') +
          ' · ' +
          list.length +
          ' piece' +
          (list.length === 1 ? '' : 's')
        el('meta').textContent = desc(c) + ' · ' + s + '\n' + key + '   ' + when(c.backup || c.played)
      })
      .catch((e) => {
        if (token === selected) say(failure(e), true)
      })
    preview.render(c.terrain, c, () => {
      if (row && token === selected) thumbnail(row, c)
    })
  }
  function browse(tab: Shelf = shelf, id = active.id) {
    shelf = tab
    page('My Worlds', saves)
    release()
    cardList.replaceChildren()
    dialog
      .querySelectorAll<HTMLElement>('[data-list]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.list === tab)))
    const query = field('search').value.trim().toLowerCase()
    const order = el<HTMLSelectElement>('sort').value
    const rows = cards
      .filter((c) => (c.name + ' ' + desc(c)).toLowerCase().includes(query))
      .filter((c) =>
        tab === 'backups' ? c.backup : tab === 'archive' ? c.archived : !c.backup && !c.archived,
      )
    if (order === 'name') rows.sort((a, b) => a.name.localeCompare(b.name))
    if (order === 'created') rows.sort((a, b) => b.created - a.created)
    if (!rows.length) {
      preview.empty()
      el('detail').hidden = true
      const blank = document.createElement('p')
      blank.className = 'wm-empty'
      blank.textContent = query
        ? 'No matching saves. Try a different name or seed.'
        : tab === 'backups'
          ? 'No backups yet. Choose Back up on a world to save a local snapshot.'
          : 'No archived worlds. Only named worlds can be archived.'
      cardList.append(blank)
      return
    }
    for (const c of rows) {
      const row = document.createElement('button')
      row.className = 'wm-card'
      row.dataset.id = c.id
      row.innerHTML =
        '<i class="wm-thumb">◈</i><span class="wm-caption"><strong></strong><b></b></span><span class="wm-when"></span>'
      row.querySelector('strong')!.textContent = c.name
      row.querySelector('b')!.textContent =
        (c.terrain.version === 1 ? 'Classic' : c.terrain.type) + ' · ' + c.terrain.seed
      const date = c.backup || c.played || c.created
      row.querySelector('.wm-when')!.textContent = c.automaticFor
        ? 'Auto · ' + new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : c.id === current.id
          ? 'In session'
          : date
            ? new Date(date).toLocaleDateString()
            : managed(c)
              ? 'New'
              : 'Direct link'
      row.title = desc(c)
      row.onclick = () => select(c)
      cardList.append(row)
      thumbnail(row, c)
    }
    select(rows.find((c) => c.id === id) ?? rows[0])
    cardList.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }
  field('search').oninput = () => browse()
  el('sort').onchange = () => browse()
  async function refresh(tab: Shelf, id?: string) {
    field('search').value = ''
    cards = await library(current)
    browse(tab, id)
  }
  function show() {
    if (document.pointerLockElement) document.exitPointerLock()
    capture = visited && document.body.classList.contains('ready') && !status() && !warning
    dialog.showModal()
    page('My Worlds', saves)
    cardList.textContent = 'Reading local saves…'
    el('detail').hidden = true
    void run(async () => {
      try {
        await refresh('worlds', current.id)
      } catch (e) {
        cards = [current]
        browse('worlds')
        throw e
      }
      if (warning || status() || session.warning) say(warning || status() || session.warning, true)
    })
  }
  dialog.onkeydown = (e) => e.stopPropagation()
  dialog.oncancel = (e) => {
    if (busy) e.preventDefault()
  }
  dialog.onclose = () => {
    capture = false
    if (session.recovery) session.acknowledge()
    warning = undefined
    preview.cancel()
    release()
    selected++
    field('file').value = ''
    confirm = undefined
    cardList.replaceChildren()
    cards = []
    active = current
  }
  button('close').onclick = () => {
    if (!busy) dialog.close()
  }
  document.getElementById('open-worlds')!.onclick = show
  document.getElementById('manage-worlds')!.onclick = show
  dialog.querySelectorAll<HTMLElement>('[data-list]').forEach(
    (b) =>
      (b.onclick = () => {
        field('search').value = ''
        browse(b.dataset.list as Shelf)
      }),
  )
  dialog.querySelectorAll<HTMLElement>('[data-back]').forEach((b) => (b.onclick = () => browse()))
  function ask(
    title: string,
    kicker: string,
    summary: string,
    info: string,
    label: string,
    name: string,
    action: (name: string) => Promise<void>,
  ) {
    page(title, review)
    el('kicker').textContent = kicker
    el('summary').textContent = summary
    el('description').textContent = info
    el('prompt').textContent = label
    edit.value = name
    button('accept').textContent = title
    button('accept').disabled = false
    confirm = action
  }
  review.onsubmit = (e) => {
    e.preventDefault()
    if (!edit.value.trim()) return say('Enter a world name.', true)
    if (confirm) void run(() => confirm!(edit.value.trim()))
  }
  button('open').onclick = () => {
    const c = active
    if (c.backup)
      void run(async () => {
        const copy = await duplicate(c, false)
        await refresh('worlds', copy.id)
        say('Backup restored as a separate world.')
      })
    else if (c.archived)
      void run(async () => {
        await update(c, { archived: false })
        await refresh('worlds', c.id)
      })
    else travel(c)
  }
  button('rename').onclick = () => {
    const c = active
    ask(
      'Rename',
      'LOCAL WORLD',
      c.name,
      'Your terrain, structures and journal stay in this world.',
      'World name',
      c.name,
      async (name) => {
        await update(c, { name })
        if (c.id === current.id) current.name = name
        await refresh(shelf, c.id)
        showLast()
      },
    )
  }
  button('archive').onclick = () =>
    void run(async () => {
      await update(active, { archived: true })
      await refresh('worlds')
      showLast()
      say('Moved to Archive. You can return this world at any time.')
    })
  button('restart').onclick = () => {
    ask(
      'Reset world',
      'CURRENT WORLD · SEED ' + current.terrain.seed,
      current.name,
      'Save a local backup, then restart this seed with buried sites. This clears terrain edits, builds, discoveries, field notes, favorite places and the return point in this world. Other worlds and blueprints stay intact.',
      'Type RESET to back up and restart',
      '',
      async (text) => {
        if (text !== 'RESET') throw Error('Type RESET to confirm. Nothing was changed.')
        safe()
        capture = false
        await restartWorld(current)
        session.acknowledge()
        location.reload()
      },
    )
  }
  button('remove').onclick = () => {
    const c = active
    ask(
      'Delete permanently',
      c.backup ? 'LOCAL BACKUP' : 'ARCHIVED WORLD',
      c.name,
      'This removes the selected local save and all its edits. Other copies are untouched.',
      'Type the full name to delete',
      '',
      async (name) => {
        if (name !== c.name) throw Error('The name does not match. Nothing was deleted.')
        await remove(c)
        await refresh(shelf)
        say('Local copy deleted.')
      },
    )
  }
  button('remember').onclick = () =>
    void run(async () => {
      safe()
      await session.remember()
      select(current)
      say(
        current.stop
          ? 'Return saved. Next visit will start here if the view and parked ship are clear.'
          : 'Return cleared. Next visit starts at the launch site.',
      )
    })
  button('rolling').onclick = () =>
    void run(async () => {
      if (!current.rolling) safe()
      await session.rolling()
      await refresh('worlds', current.id)
      say(
        current.rolling
          ? 'First backup saved. Keep the latest three automatic copies, checking for edits every 10 minutes.'
          : 'Rolling backups off. Existing copies are still available.',
      )
    })
  button('save-as').onclick = () => {
    const c = active
    ask(
      'Save as',
      'INDEPENDENT COPY',
      c.name,
      'Copy the terrain, buildings, excavation and journal into a new local save. The original world stays available.',
      'New world name',
      c.name.slice(0, 54) + ' · Copy',
      async (name) => {
        if (c.id === current.id) safe()
        const a = await snapshot(c)
        const copy = await create(name, c.terrain, c.preview, a.changes, false, c.photo)
        await refresh('worlds', copy.id)
        say('Saved an independent copy. The original is unchanged.')
      },
    )
  }
  button('backup').onclick = () =>
    void run(async () => {
      if (active.id === current.id) safe()
      const c = await duplicate(active, true)
      await refresh('backups', c.id)
      say('Local backup saved. Export a file for protection outside this browser.')
    })
  button('copy').onclick = async () => {
    const url = terrainURL(active.terrain, new URL(location.href)).href
    try {
      await navigator.clipboard.writeText(url)
      say('Terrain link copied. Export a file to share edits.')
    } catch {
      say(url)
    }
  }
  button('export').onclick = () =>
    void run(async () => {
      if (active.id === current.id) safe()
      const c = active
      const personal = field('include').checked
      const file = exportFile(await snapshot(c), personal)
      field('include').checked = false
      const a = document.createElement('a')
      const url = URL.createObjectURL(file)
      a.href = url
      a.download = c.name.replace(/[^a-z0-9_-]+/gi, '-') + '.frontier.json'
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 30000)
      say(
        personal
          ? 'Export prepared with favorite places.'
          : 'Export prepared without favorite places. Local return points stay on this device.',
      )
    })
  button('import').onclick = () => field('file').click()
  field('file').onchange = () =>
    void run(async () => {
      const file = field('file').files?.[0]
      field('file').value = ''
      if (!file) return
      const a = await importFile(file)
      const n = a.changes.parts?.length ?? 0
      const collision = cards.some((c) => c.name === a.name)
      const included = [
        n + ' building piece' + (n === 1 ? '' : 's'),
        a.changes.ground && 'terrain edits',
        a.changes.rocks && 'excavation',
        a.changes.paint && 'surface changes',
        a.changes.book && 'journal',
        a.changes.book?.places?.length && 'favorite places',
      ]
        .filter(Boolean)
        .join(' · ')
      let map: Blob | undefined
      ask(
        'Import copy',
        'PORTABLE WORLD   /   IMPORT',
        a.name,
        terrainName(a.terrain) +
          ' · ' +
          a.terrain.seed +
          '\n' +
          included +
          '\n\n' +
          (collision ? 'A world with this name already exists. ' : '') +
          'Your existing worlds will stay intact.',
        'New world name',
        collision ? a.name.slice(0, 54) + ' · Copy' : a.name,
        async (name) => {
          const c = await create(name, a.terrain, map, a.changes)
          await refresh('worlds', c.id)
          say('World imported. All existing saves were preserved.')
        },
      )
      button('accept').disabled = true
      preview.render(a.terrain, undefined, (img) => {
        map = img
        button('accept').disabled = false
      })
    })
  const seed = field('seed'),
    type = el<HTMLSelectElement>('type')
  for (const t of types) type.add(new Option(t, t))
  type.add(new Option('Veyra · V3', district))
  const sliders = controls.map((title, i) => {
    const row = document.createElement('div')
    row.innerHTML =
      '<label for="wm-slider-' +
      i +
      '">' +
      title +
      '<output></output></label><input type="range" min="0" max="100" step="1" id="wm-slider-' +
      i +
      '">'
    el('sliders').append(row)
    return row.querySelector('input')!
  })
  let pending: Recipe | undefined, map: Blob | undefined
  function survey() {
    const values = sliders.map((input) => {
      input.parentElement!.querySelector('output')!.textContent = input.value
      return Number(input.value)
    })
    pending = recipe(type.value, seed.value, values)
    map = undefined
    button('submit').disabled = true
    if (seedCharacters(seed.value).length > seedLimit)
      say('Only the first 64 seed characters will be used.', true)
    else
      say(
        'Preview shows base terrain. Each new world starts with independent saves, even with the same seed.',
      )
    preview.render(pending, undefined, (img) => {
      map = img
      button('submit').disabled = false
    })
  }
  function reset() {
    sliders.forEach((s, i) => (s.value = String(defaults[i])))
    survey()
  }
  button('new').onclick = () => {
    page('New world', form)
    type.value = 'Archipelago'
    field('input').value =
      'Aether ' + (1 + cards.filter((c) => managed(c) && !c.backup).length).toString().padStart(2, '0')
    seed.value = randomSeed()
    reset()
    field('input').select()
  }
  button('clone').onclick = () => {
    if (active.terrain.version === 1) return
    const t = active.terrain
    page('New world', form)
    type.value = t.type
    field('input').value = active.name.slice(0, 40) + ' · New'
    seed.value = t.seed
    sliders.forEach((s, i) => (s.value = String((t.tuning ?? defaults)[i])))
    survey()
    field('input').select()
  }
  button('roll').onclick = () => {
    seed.value = randomSeed()
    survey()
  }
  button('reset').onclick = reset
  form.oninput = (e) => {
    if (e.target !== field('input')) survey()
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    if (!pending || !map) return
    const t = pending
    void run(async () => {
      safe()
      const name = field('input').value.trim()
      if (!name) throw Error('Enter a world name.')
      const card = await create(name, t, map)
      travel(card)
    })
  }
  return {
    dialog,
    show,
    get capture() {
      return capture
    },
    photograph() {
      capture = false
      return (photo: Blob) => {
        current.photo = photo
        void update(current, { photo }).catch(() => {})
        const card = cards.find((c) => c.id === current.id)
        if (!card) return
        card.photo = photo
        if (active.id === current.id && !saves.hidden && !el('detail').hidden) displayPhoto(card)
        for (const row of cardList.querySelectorAll<HTMLElement>('.wm-card')) {
          if (row.dataset.id !== current.id) continue
          row.querySelector('img')?.setAttribute('class', 'wm-thumb')
          thumbnail(row, card)
        }
      }
    },
  }
}
