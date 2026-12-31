// Each layer writes a complete replacement. A newer write supersedes an older
// failure only for that layer (e.g. painting cannot clear a failed dig).
type State = 'Saving…' | 'Saved' | 'Save failed'
type Attempt = { retry: () => void; state: State; quota: boolean }
const pending = new Map<string, Attempt>()
const marker = (key: string | number) => 'frontier.pending.' + key
export function interrupted(key: number | string) {
  try {
    return !!localStorage.getItem(marker(key))
  } catch {
    return false
  }
}
export function acknowledge(key: number | string) {
  try {
    localStorage.removeItem(marker(key))
  } catch {
    /* Storage may be disabled. */
  }
}

export function saving(
  key: number | string,
  layer: string,
  report: (state: State) => void,
  retry: () => void,
  write: () => IDBTransaction,
) {
  const attempt: Attempt = { state: 'Saving…', retry, quota: false }
  pending.set(layer, attempt)
  try {
    localStorage.setItem(marker(key), '1')
  } catch {
    /* IndexedDB can still succeed. */
  }
  function notify() {
    const relevant = [...pending].filter(([name]) => name.split('.')[0] === layer.split('.')[0])
    report(
      relevant.some(([, a]) => a.state === 'Save failed')
        ? 'Save failed'
        : relevant.length
          ? 'Saving…'
          : 'Saved',
    )
    window.dispatchEvent(new Event('frontier-save'))
  }
  function finish(ok: boolean, error?: unknown) {
    if (pending.get(layer) !== attempt) return
    if (ok) {
      pending.delete(layer)
      if (!pending.size) acknowledge(key)
    } else {
      attempt.state = 'Save failed'
      attempt.quota = error instanceof DOMException && error.name === 'QuotaExceededError'
    }
    notify()
  }
  notify()
  try {
    const tx = write()
    tx.oncomplete = () => finish(true)
    tx.onabort = () => finish(false, tx.error)
  } catch (e) {
    finish(false, e)
  }
}
export function saveProblem() {
  for (const a of pending.values())
    if (a.state === 'Save failed')
      return (
        (a.quota ? 'Storage full.' : 'Save interrupted.') +
        ' Your latest edits are still in memory. Free space if needed and retry.'
      )
  return pending.size ? 'Finishing a save. Please retry in a moment.' : ''
}
export function canRetry() {
  return [...pending.values()].some((a) => a.state === 'Save failed')
}
export function retrySaves() {
  for (const a of [...pending.values()]) if (a.state === 'Save failed') a.retry()
}
