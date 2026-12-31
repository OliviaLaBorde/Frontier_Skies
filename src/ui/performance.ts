import { pacing, type FrameProfile } from '../render/profile'
import { DT } from '../sim/clock'
import './performance.css'

export function performancePanel(host: HTMLElement, profile: FrameProfile, graphics: () => string) {
  const readings = document.createElement('div')
  const panel = document.createElement('section')
  panel.id = 'timings'
  panel.innerHTML = `<div><strong>Frame time</strong><span></span>
    <button type="button" title="Copy recent timings, graphics settings, world seed and coordinates">Copy stats</button></div>
    <canvas width="720" height="100" aria-label="Recent frame times in milliseconds"></canvas>
    <div></div>`
  host.append(readings, panel)
  const ctx = panel.querySelector('canvas')!.getContext('2d')!
  const title = panel.querySelector('span')!
  const text = panel.lastElementChild!
  const copy = panel.querySelector('button')!
  copy.disabled = true
  let snapshot = ''
  let timeout = 0
  copy.onkeydown = (e) => {
    if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation()
  }
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(snapshot)
      copy.textContent = 'Copied'
    } catch {
      copy.textContent = 'No access'
    }
    window.clearTimeout(timeout)
    timeout = window.setTimeout(() => {
      copy.textContent = 'Copy stats'
    }, 1800)
  }
  function reset() {
    title.textContent = 'Waiting for play'
    text.textContent = ''
    copy.disabled = true
    ctx.clearRect(0, 0, 720, 100)
  }
  function paint() {
    const frames = profile.history()
    const stats = pacing(frames.map((f) => f.ms))
    ctx.clearRect(0, 0, 720, 100)
    if (!stats) return reset()
    title.textContent = stats.n + ' frames · 16.7 ms'
    for (const [i, f] of frames.entries()) {
      ctx.fillStyle = f.ms > 50 ? '#ff8872' : f.ms > 20 ? '#ffca7e' : '#77decb'
      ctx.fillRect(720 + 3 * (i - frames.length), 100, 2, -Math.min(100, f.ms * 1.5))
    }
    for (const y of [50, 75]) {
      ctx.fillStyle = y === 75 ? '#fff9' : '#fff4'
      ctx.fillRect(0, y, 720, 1)
    }
    const mean = (values: number[]) =>
      values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : '—'
    const gpu = frames.flatMap((f) => (f.gpu === null ? [] : [f.gpu]))
    const last = frames.at(-1)!
    const key = frames.filter((f) => f.input !== null).at(-1)?.input
    const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
    const ms = (v: number) => v.toFixed(1)
    text.textContent = [
      '1% low ' +
        (stats.n < 100 ? '…' : ms(stats.low)) +
        ' fps   p95 ' +
        ms(stats.p95) +
        ' ms   >50 ms ' +
        stats.hitches,
      'CPU ' +
        mean(frames.map((f) => f.cpu)) +
        ' ms   GPU ' +
        (gpu.length ? mean(gpu) + ' ms' : 'n/a') +
        '   WASD→draw ' +
        (key == null ? '—' : ms(key) + ' ms'),
      'Sim ' +
        mean(frames.map((f) => f.sim)) +
        '   Stream ' +
        mean(frames.map((f) => f.terrain + f.plants)) +
        '   Render ' +
        mean(frames.map((f) => f.render)) +
        ' ms',
      '90 Hz  ' +
        (frames.reduce((n, f) => n + f.ticks, 0) * DT).toFixed(2) +
        ' / ' +
        ((stats.n * stats.mean) / 1000).toFixed(2) +
        ' s   Owed ' +
        ms(last.debt) +
        ' ms   Skipped ' +
        ms(frames.reduce((n, f) => n + f.dropped, 0)) +
        ' ms',
      'Tools + build ' +
        mean(frames.map((f) => f.tools + f.build)) +
        '   Air ' +
        mean(frames.map((f) => f.air)) +
        '   HUD + audio ' +
        mean(frames.map((f) => f.hudAudio)) +
        ' ms',
      frames.reduce((n, f) => n + f.tiles, 0) +
        ' tile builds   ' +
        frames.filter((f) => f.vegetation).length +
        ' plant updates',
      last.meshes +
        ' active meshes   JS heap ' +
        (heap ? '≈ ' + Math.round(heap.usedJSHeapSize / 1048576) + ' MiB' : 'n/a'),
    ].join('\n')
    snapshot = [
      'Frontier Skies · ' +
        document.querySelector('#world-name')?.textContent +
        ' · ' +
        document.querySelector('time')?.textContent,
      graphics() + ' · ' + innerWidth + ' × ' + innerHeight + ' window',
      readings.innerText,
      stats.n +
        ' frames · ' +
        ms(stats.fps) +
        ' fps · max ' +
        ms(stats.worst) +
        ' ms · ' +
        gpu.length +
        ' GPU samples',
      text.textContent,
      'Buffers ' + [...new Set(frames.map((f) => f.width + '×' + f.height))].join(', '),
    ].join('\n')
    copy.disabled = false
  }
  return { readings, paint, reset }
}
