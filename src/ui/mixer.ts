import { capture } from '../audio/capture'
import { groups, minDb, maxDb, meter, type Channel, type SoundMixer } from '../audio/mixer'
import { clamp } from '../world/noise'
import './mixer.css'

const gainText = (value: number) =>
  value === minDb ? '−∞' : (value > 0 ? '+' : '') + value.toFixed(1).replace('-', '−')
const hzText = (hz: number) => (!hz ? 'Off' : hz < 1000 ? hz + ' Hz' : (hz / 1000).toFixed(2) + ' kHz')
const bar = '<span class="mix-bar"><i></i></span>'
const cutoff = (position: number) =>
  position === 1000 ? 0 : Math.round(80 * (18000 / 80) ** (position / 999))
const position = (hz: number) => (hz ? Math.round((999 * Math.log(hz / 80)) / Math.log(18000 / 80)) : 1000)

export function soundPanel(desk: SoundMixer, diag: HTMLElement, close: () => void) {
  const panel = document.createElement('section')
  const badge = document.createElement('div')
  panel.id = 'mixer'
  panel.className = 'glass'
  panel.setAttribute('aria-label', 'Sound mixer')
  badge.id = 'mix-badge'
  panel.hidden = badge.hidden = true
  panel.innerHTML = `
   <div class="mix-head">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6m4-10v14m4-17v20m4-16v12m4-9v6"/></svg>
    <strong>Sound mixer</strong>
    <div id="mix-master"><span>OUT</span><output>−∞ dB</output>${bar}</div>
    <button id="mix-close" title="Close diagnostics (F3)" aria-label="Close diagnostics">×</button>
   </div>
   <div class="mix-actions">
     <button id="mix-clear" title="Clear solos and mutes">Clear S/M</button>
     <button id="mix-bypass" title="Compare the original gains and filters while keeping solos and mutes" aria-pressed="false">Bypass edits</button>
     <button id="mix-copy" title="Copy mix settings and location to the clipboard">Copy mix</button>
     <button id="mix-record" title="Record 10 seconds of game output and download a stereo WAV">10 s WAV</button>
     <button id="mix-reset" title="Reset the mixer to default">Reset</button>
   </div>
   <div id="mix-list"></div>
   <div class="mix-tone">
    <div><strong id="mix-focus"></strong><output id="mix-level">−∞ dB</output>
      <button id="mix-flat">Reset channel</button></div>
    <div><label for="mix-cut">Low-pass</label><input id="mix-cut" type="range" min="0" max="1000" step="1" />
    <output id="mix-hz" for="mix-cut"></output></div>
   </div>
   <div id="mix-hint" role="status"></div>`
  document.body.append(panel, badge)
  const get = <T extends HTMLElement = HTMLElement>(id: string) => panel.querySelector<T>('#mix-' + id)!
  const list = get('list'),
    cut = get<HTMLInputElement>('cut'),
    hint = get('hint')
  const rows = new Map<
    Channel,
    {
      row: HTMLElement
      slider: HTMLInputElement
      solo: HTMLButtonElement
      mute: HTMLButtonElement
      db: HTMLElement
      bar: HTMLElement
    }
  >()
  let focus: Channel = 'wind',
    message = '',
    timer = 0,
    confirmUntil = 0
  const selected = () => desk.strips.get(focus)!
  const describe = () => {
    const solos = desk.solos
    const muted = [...desk.strips.values()].filter((s) => s.mute)
    return [
      solos.length ? 'Solo · ' + solos.map((s) => s.name).join(' + ') : '',
      muted.length ? muted.length + ' muted' : '',
      desk.bypass ? 'Edits bypassed' : '',
    ]
      .filter(Boolean)
      .join('   /   ')
  }
  function showHint() {
    hint.textContent =
      message ||
      (document.pointerLockElement
        ? 'Esc releases mouse   ·   F3 closes mixer'
        : desk.sessionOnly
          ? 'Session only · Local storage unavailable'
          : 'Click M to mute   ·   S to solo   ·   Shift-click S to combine')
  }
  function notice(text: string) {
    message = text
    showHint()
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      message = ''
      showHint()
      get('reset').textContent = 'Reset'
      confirmUntil = 0
    }, 2200)
  }
  function paint() {
    const current = selected()
    const status = describe()
    badge.textContent = 'F3   /   ' + status
    badge.hidden = !status || !diag.hidden
    get<HTMLButtonElement>('clear').disabled = ![...desk.strips.values()].some((s) => s.mute || s.solo)
    get('bypass').setAttribute('aria-pressed', String(desk.bypass))
    get('focus').textContent = current.name
    cut.value = String(position(current.cutoff))
    get('hz').textContent = hzText(current.cutoff)
    cut.setAttribute('aria-valuetext', hzText(current.cutoff))
    panel.classList.toggle('bypassed', desk.bypass)
    for (const [id, r] of rows) {
      const s = desk.strips.get(id)!
      r.row.classList.toggle('selected', focus === id)
      r.row.classList.toggle('quiet', !desk.audible(s))
      r.row.classList.toggle('filtered', !!s.cutoff)
      r.slider.value = String(s.db)
      r.db.textContent = gainText(s.db)
      r.slider.setAttribute('aria-valuetext', s.db === minDb ? 'Off' : gainText(s.db) + ' dB')
      r.solo.setAttribute('aria-pressed', String(s.solo))
      r.mute.setAttribute('aria-pressed', String(s.mute))
    }
    showHint()
  }
  function edit() {
    desk.bypass = false
    desk.apply()
    paint()
  }
  for (const [group, tracks] of groups) {
    const heading = document.createElement('div')
    heading.className = 'mix-group'
    heading.innerHTML = '<span>' + group + '</span><span>Gain · dB</span>'
    list.append(heading)
    for (const [id, name] of tracks) {
      const s = desk.strips.get(id)!
      const row = document.createElement('div')
      row.className = 'mix-row'
      row.dataset.channel = id
      row.innerHTML = `<button class="mix-name" title="Select ${name} to adjust the low-pass filter">${name}${bar}</button>
       <button class="mix-mute" aria-label="Mute ${name}" title="Mute ${name}">M</button>
       <button class="mix-solo" aria-label="Solo ${name}" title="Solo ${name} · Shift-click to combine">S</button>
       <input type="range" min="${minDb}" max="${maxDb}" step="0.5" aria-label="${name} gain" title="Double-click for default gain" />
       <output></output>`
      const slider = row.querySelector('input')!,
        mute = row.querySelector<HTMLButtonElement>('.mix-mute')!,
        solo = row.querySelector<HTMLButtonElement>('.mix-solo')!
      rows.set(id, {
        row,
        slider,
        solo,
        mute,
        db: row.querySelector('output')!,
        bar: row.querySelector('i')!,
      })
      row.addEventListener('focusin', () => {
        if (focus !== id) {
          focus = id
          paint()
        }
      })
      row.querySelector('button')!.onclick = () => {
        focus = id
        paint()
      }
      solo.onclick = (e) => {
        focus = id
        desk.solo(id, e.shiftKey)
        paint()
      }
      mute.onclick = () => {
        focus = id
        desk.mute(id)
        paint()
      }
      slider.oninput = () => {
        focus = id
        s.db = Number(slider.value)
        edit()
      }
      slider.onchange = () => desk.save()
      slider.ondblclick = () => {
        s.db = s.defaultDb
        edit()
        desk.save()
      }
      list.append(row)
    }
  }
  cut.oninput = () => {
    selected().cutoff = cutoff(Number(cut.value))
    edit()
  }
  cut.onchange = () => desk.save()
  cut.ondblclick = () => {
    selected().cutoff = selected().defaultCutoff
    edit()
    desk.save()
  }
  get('flat').onclick = () => {
    selected().reset()
    edit()
    desk.save()
  }
  get('clear').onclick = () => {
    desk.clear()
    paint()
  }
  get('bypass').onclick = () => {
    desk.bypass = !desk.bypass
    desk.apply()
    paint()
  }
  get('reset').onclick = () => {
    if (performance.now() > confirmUntil) {
      notice('Click Reset again to clear all channel edits, solos and mutes')
      confirmUntil = performance.now() + 2100
      get('reset').textContent = 'Reset?'
      return
    }
    confirmUntil = 0
    get('reset').textContent = 'Reset'
    desk.reset()
    paint()
    notice('Mixer reset')
  }
  const record = get<HTMLButtonElement>('record')
  record.onclick = async () => {
    if (!desk.master?.context.audioWorklet) {
      notice('Capture unavailable · Use localhost or HTTPS with audio enabled')
      return
    }
    const sources = desk.solos.map((s) => s.id).join('-') || 'mix'
    record.disabled = true
    record.textContent = '● REC'
    try {
      const file = await capture(desk.master)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = 'Frontier-' + sources + '-' + Date.now() + '.wav'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      notice('Stereo WAV ready · Check your downloads')
    } catch {
      notice('Audio capture failed · Try again')
    } finally {
      record.disabled = false
      record.textContent = '10 s WAV'
    }
  }
  get('copy').onclick = async () => {
    const changes = [...desk.strips.values()].filter((s) => s.db || s.cutoff || s.edited || s.mute || s.solo)
    const levels = ['volume', 'ambience', 'footsteps'].map(
      (id) => id + ' ' + (document.getElementById(id) as HTMLInputElement).value + '%',
    )
    const lines = [
      'Frontier Skies · ' + document.querySelector('#world-name')?.textContent,
      ...diag.innerText.split('\n').filter((line) => /^(XYZ|Seed)|m\/s to/.test(line)),
      document.querySelector('time')?.textContent,
      levels.join(' · '),
      describe() || 'Full mix',
      ...changes.map((s) =>
        [s.name, gainText(s.db) + ' dB', 'LP ' + hzText(s.cutoff), s.solo ? 'Solo' : '', s.mute ? 'Mute' : '']
          .filter(Boolean)
          .join(' · '),
      ),
    ]
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      notice('Mix and location copied')
    } catch {
      notice('Clipboard unavailable · Take a screenshot of the mixer')
    }
  }
  get('close').onclick = close
  // Native control keys must not pitch the aircraft, jump or place a piece.
  panel.onkeydown = (e) => {
    if (
      [
        'Space',
        'Enter',
        'ArrowUp',
        'ArrowDown',
        'ArrowRight',
        'ArrowLeft',
        'Home',
        'End',
        'PageUp',
        'PageDown',
        'Tab',
      ].includes(e.code)
    )
      e.stopPropagation()
  }
  document.addEventListener('pointerlockchange', showHint)
  const taps: { tap: ReturnType<typeof meter>; bar: HTMLElement; id?: Channel; db: number }[] = []
  const masterLabel = get('master').querySelector('output')!,
    level = get('level')
  let last = -Infinity
  function tick() {
    const visible = !panel.hidden && panel.getClientRects().length > 0
    if (!visible || !desk.master) {
      for (const { tap } of taps) tap.dispose()
      taps.length = 0
      return
    }
    if (!taps.length) {
      taps.push({ tap: meter(desk.master), bar: get('master').querySelector('i')!, db: -90 })
      for (const [id, r] of rows) {
        const input = desk.strips.get(id)!.input
        if (input) taps.push({ id, tap: meter(input), bar: r.bar, db: -90 })
      }
    }
    for (const m of taps) {
      m.db = Math.max(m.tap.read(), m.db - 4, -90)
      m.bar.style.transform = 'scaleX(' + clamp((m.db + 84) / 84) + ')'
      if (!m.id || m.id === focus) {
        const out = m.id ? level : masterLabel
        out.textContent = m.db <= -84 ? '−∞ dB' : Math.round(m.db) + ' dB'
      }
    }
  }
  return {
    toggle() {
      panel.hidden = diag.hidden
      document.body.classList.toggle('mixing', !panel.hidden)
      paint()
      tick()
    },
    update() {
      if (panel.hidden) return
      const now = performance.now()
      if (now - last < 65) return
      last = now
      tick()
    },
  }
}
