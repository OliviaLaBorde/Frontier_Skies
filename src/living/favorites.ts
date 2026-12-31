import type { Explorer } from '../sim/explorer'
import type { Aircraft } from '../flight/aircraft'
import type { Journal } from './journal'
import { degreesText, distanceText, bearing } from './journal'
import { maxPlaces, returnTo, validView, view, type Place } from '../worlds/places'

export function favorites(
  root: HTMLElement,
  book: Journal,
  player: Explorer,
  aircraft: Aircraft,
  locate: (v: Place) => void,
  close: () => void,
  refresh: () => void,
) {
  const get = (id: string) => root.querySelector<HTMLElement>('#' + id)!
  const tab = get('places-tab'),
    notes = get('notes-tab'),
    panel = get('places'),
    form = root.querySelector<HTMLFormElement>('#place-form')!,
    field = form.querySelector('input')!,
    send = form.querySelector('button')!,
    cancel = get('place-cancel'),
    message = get('place-message')
  let editing: Place | undefined, removing: Place | undefined
  function edit(v?: Place) {
    editing = v
    removing = undefined
    field.value = v?.name ?? ''
    send.textContent = v ? 'Rename' : 'Save view'
    cancel.hidden = !v
    message.textContent = ''
    if (v) field.select()
  }
  function select(active: boolean) {
    panel.hidden = !active
    get('records').hidden = get('count').hidden = active
    tab.ariaPressed = String(active)
    notes.ariaPressed = String(!active)
    edit()
    draw()
  }
  notes.onclick = () => select(false)
  tab.onclick = () => select(true)
  cancel.onclick = () => edit()
  field.onkeydown = (e) => {
    e.stopPropagation()
    if (e.key === 'Escape') {
      edit()
      field.blur()
    }
  }
  function unavailable() {
    return aircraft.occupied
      ? 'Land and exit the Peregrine first.'
      : player.study || document.body.matches('.seated,.building,.terraform')
        ? 'Stand up and close tools first.'
        : ''
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const name = field.value.trim()
    if (!name) {
      message.textContent = 'Choose a name for this view.'
      return
    }
    if (editing) book.changePlaces(book.places.map((v) => (v.id === editing?.id ? { ...v, name } : v)))
    else {
      const reason = unavailable()
      if (reason || !validView(player)) {
        message.textContent = reason || 'Move within the region first.'
        return
      }
      if (book.places.length >= maxPlaces) {
        message.textContent = 'All 64 places are in use. Remove one first.'
        return
      }
      book.changePlaces([{ id: crypto.randomUUID(), name, ...view(player) }, ...book.places])
    }
    edit()
    field.blur()
    get('place-list').scrollTop = 0
    refresh()
  }
  function draw() {
    tab.textContent = '★  Places' + (book.places.length ? '  ·  ' + book.places.length : '')
    if (panel.hidden) return
    const list = get('place-list')
    list.replaceChildren()
    if (!book.places.length) {
      list.innerHTML =
        '<p>Save the view you’re looking at. Come back in free camera or follow a course here from anywhere in this world.</p>'
    }
    for (const v of book.places) {
      const card = document.createElement('article')
      card.innerHTML = '<strong></strong><small></small><div></div>'
      card.querySelector('strong')!.textContent = v.name
      const heading = ((Math.round((v.yaw * 180) / Math.PI) % 360) + 360) % 360
      card.querySelector('small')!.textContent =
        distanceText(bearing(aircraft.occupied ? aircraft : player, v).distance) +
        '   ·   ' +
        Math.round(v.y) +
        ' m   ·   ' +
        degreesText(heading)
      const action = (label: string, fn: () => void) => {
        const b = document.createElement('button')
        b.textContent = label
        b.onclick = fn
        card.querySelector('div')!.append(b)
      }
      if (removing === v) {
        action('Cancel', () => {
          removing = undefined
          draw()
        })
        action('Confirm removal', () => {
          book.changePlaces(book.places.filter((p) => p !== v))
          edit()
          refresh()
        })
      } else {
        action('Course', () => {
          message.textContent = ''
          locate(v)
        })
        action('Return', () => {
          const reason = unavailable()
          if (reason) message.textContent = reason
          else if (returnTo(player, aircraft, v)) close()
          else message.textContent = 'View blocked. Choose Course for directions instead.'
        })
        action('Rename', () => {
          edit(v)
          draw()
        })
        action('Remove', () => {
          edit()
          removing = v
          draw()
        })
      }
      list.append(card)
    }
  }
  return {
    draw,
    reset: () => {
      edit()
      draw()
    },
  }
}
