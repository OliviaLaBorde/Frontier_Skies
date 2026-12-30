import { chart } from './chart'
import type { Region } from '../world/field'
import type { Card, Terrain } from './definition'
import { terrainName } from './definition'
import { update } from './catalog'

export function previews(root: HTMLDialogElement, current: Card, region: Region) {
  const image = root.querySelector<HTMLImageElement>('#wm-image')!
  const message = root.querySelector<HTMLElement>('#wm-loader')!
  const stamp = root.querySelector<HTMLElement>('#wm-stamp')!
  let url = '',
    revision = 0,
    timer = 0,
    worker: Worker | undefined
  function cancel() {
    revision++
    window.clearTimeout(timer)
    worker?.terminate()
    worker = undefined
    URL.revokeObjectURL(url)
    image.hidden = true
    image.removeAttribute('src')
  }
  function render(t: Terrain, card?: Card, ready?: (map: Blob) => void) {
    cancel()
    const token = revision
    stamp.textContent = terrainName(t).toUpperCase() + '   /   V' + t.version
    message.hidden = false
    message.textContent = 'Surveying terrain…'
    const finish = (map?: Blob, error?: string) => {
      if (token !== revision) return
      worker?.terminate()
      worker = undefined
      if (!map) {
        message.textContent = error || 'Map unavailable'
        return
      }
      url = URL.createObjectURL(map)
      image.src = url
      image.hidden = false
      message.hidden = true
      if (card && !card.preview) {
        card.preview = map
        update(card, { preview: map }).catch(() => {})
      }
      ready?.(map)
    }
    if (card?.preview) return finish(card.preview)
    if (card?.id === current.id) {
      chart(region)
        .then((map) => finish(map))
        .catch(() => finish())
      return
    }
    timer = window.setTimeout(() => {
      try {
        worker = new Worker(new URL('./preview.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = ({ data }) => finish(data.map, data.error)
        worker.onerror = () => finish()
        worker.postMessage(t)
      } catch {
        finish()
      }
    }, 220)
  }
  return {
    cancel,
    render,
    empty() {
      cancel()
      stamp.textContent = 'FRONTIER SKIES'
      message.hidden = false
      message.textContent = 'No world selected'
    },
  }
}
