import { duplicate, update } from './catalog'
import { dataKey, type Card } from './definition'
import { acknowledge, canRetry, interrupted, retrySaves, saveProblem } from './writes'
import type { Stop } from './places'

export function session(current: Card, available: () => boolean, getStop: () => Stop | undefined) {
  const key = dataKey(current)
  const recovery = interrupted(key)
  let dirty = false,
    savingBackup = false,
    backupError = ''
  const badge = document.createElement('div')
  badge.id = 'save-state'
  badge.className = 'glass'
  badge.role = 'status'
  document.body.append(badge)
  const status = () =>
    saveProblem() ||
    (!available()
      ? 'Session only. Some local data could not be loaded. Check your backups before leaving.'
      : '')
  let timer = 0
  function show() {
    const message = status() || backupError
    clearTimeout(timer)
    const waiting = message.startsWith('Finishing')
    badge.classList.toggle('error', !!message && !waiting)
    badge.hidden = true
    if (waiting)
      timer = window.setTimeout(() => {
        badge.hidden = false
        badge.textContent = 'Saving…'
      }, 350)
    else if (message) {
      badge.textContent =
        (canRetry() ? 'Unsaved edits' : backupError ? 'Backup failed' : 'Session only') + '  ·  H → My Worlds'
      badge.hidden = false
    }
    window.dispatchEvent(new Event('frontier-status'))
  }
  show()
  window.addEventListener('frontier-save', () => {
    dirty = true
    show()
  })
  window.addEventListener('beforeunload', (e) => {
    if (saveProblem()) {
      e.preventDefault()
      e.returnValue = true
    }
  })
  async function backup() {
    if (savingBackup || status()) return
    savingBackup = true
    dirty = false
    try {
      await duplicate(current, true, true)
      backupError = ''
    } catch (e) {
      dirty = true
      backupError = 'Automatic backup failed. Check storage space. Earlier backups are intact.'
      throw e
    } finally {
      savingBackup = false
      show()
    }
  }
  window.setInterval(
    () => {
      if (current.rolling && dirty && !document.hidden) return backup().catch(() => {})
    },
    10 * 60 * 1000,
  )
  return {
    status,
    recovery,
    canRetry,
    retrySaves,
    acknowledge: () => {
      if (!saveProblem()) acknowledge(key)
    },
    get warning() {
      return backupError
    },
    async rolling() {
      if (!current.rolling) await backup()
      const rolling = !current.rolling
      await update(current, { rolling })
      current.rolling = rolling
      backupError = ''
      show()
    },
    async remember() {
      const stop = current.stop ? undefined : getStop()
      if (!current.stop && !stop)
        throw Error('Leave the aircraft, close tools and stand or hover in a clear spot first.')
      await update(current, { stop })
      current.stop = stop
    },
  }
}

// Copy one submitted game frame before the browser discards its drawing buffer.
// The DOM, diagnostics and menus never enter this canvas.
export function photograph(canvas: HTMLCanvasElement, ready: (image: Blob) => void) {
  const thumb = document.createElement('canvas')
  thumb.width = 960
  thumb.height = 540
  const scale = Math.max(thumb.width / canvas.width, thumb.height / canvas.height)
  const w = canvas.width * scale,
    h = canvas.height * scale
  const ctx = thumb.getContext('2d')
  if (!ctx) return
  ctx.drawImage(canvas, (thumb.width - w) / 2, (thumb.height - h) / 2, w, h)
  thumb.toBlob(
    (image) => {
      if (image) ready(image)
    },
    'image/jpeg',
    0.84,
  )
}
export type Session = ReturnType<typeof session>
