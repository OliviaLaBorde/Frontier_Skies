import type { Climate } from './climate'
import type { Journal } from './journal'
import { fix, references, type Instrument, type Ridge } from './ridge'
import { random } from '../world/noise'
import './northRidge.css'

const carving =
  'Two little windows under a crooked roof. Someone started a third window and stopped halfway through.'
const flute = `<svg viewBox="0 0 400 154" role="img" aria-label="A wooden flute with an unfinished house scratched into it">
  <g transform="rotate(-13 200 76)">
  <path fill="#c37c40" d="M23 62h315l34-6v42l-34-6H23l-7-8V70Z"/>
  <path fill="#f5c783" d="M23 62h315l34-6v25l-34-2H16v-9Z"/>
  <path stroke="#84562e" d="M44 72h50m-12 14h110m43 1h99l32 6M104 66h152"/>
  <path fill="#4b3025" d="M40 66h23v12H40Z"/>
  ${[28, 68, 267, 346, 364].map((x) => `<rect x="${x}" y="59" width="8" height="36" rx="2" fill="#8d4f30" stroke="#efb354"/>`).join('')}
  ${Array.from({ length: 6 }, (_, i) => `<circle cx="${100 + i * 27}" cy="75" r="6.4" fill="#3c271f" stroke="#b27a50"/>`).join('')}
  <path d="M285 72l14-8 35 7m-45-1v15h42V71m-36 5h6v5h-6zm12 0h6v5h-6zm12 5v-5h5" fill="none" stroke="#724027"/>
  </g></svg>`

// The field stop cuts off both ends of the installation. Its radius is
// several times larger than the eyepiece, even at the lowest magnification.
function eyepiece() {
  const rng = random(1742)
  return `<svg viewBox="0 0 480 480" role="img" aria-label="A vast orbital arc above a sunlit band of cloud">
  <defs>
    <linearGradient id="nr-sunrise" x2="0" y2="1">
      <stop stop-color="#02091a"/><stop offset=".4" stop-color="#1c4163"/><stop offset=".65" stop-color="#89a9bf"/>
      <stop offset=".76" stop-color="#ffcb92"/><stop offset=".81" stop-color="#f7996e"/><stop offset="1" stop-color="#263958"/>
    </linearGradient>
    <radialGradient id="nr-halo"><stop stop-color="#fff5c9"/><stop offset="1" stop-color="#ffc763" stop-opacity="0"/></radialGradient>
    <clipPath id="nr-lens"><circle cx="240" cy="240" r="221"/></clipPath>
  </defs>
  <g clip-path="url(#nr-lens)">
    <path fill="url(#nr-sunrise)" d="M0 0H480V480H0Z"/>
    ${Array.from({ length: 160 }, () => `<circle fill="#fff4dd" cx="${rng() * 480}" cy="${rng() * 298}" r="${rng() ** 3 * 1.35 + 0.2}" opacity="${0.25 + 0.75 * rng()}"/>`).join('')}
    <circle cx="180" cy="384" r="120" fill="url(#nr-halo)"/>
    <circle cx="180" cy="384" r="16" fill="#fff6d6"/>
    ${Array.from({ length: 5 }, (_, j) => `<path fill="#223951" opacity="${0.2 + j * 0.13}" d="M0 480V${380 + j * 10} ${Array.from({ length: 48 }, (_, i) => `L${i * 11} ${380 + j * 10 - rng() * 9 + 6 * Math.sin(i * 0.49 + j)}`).join(' ')}V480Z"/>`).join('')}
    <g class="nr-transit">
      <g transform="translate(352 736) rotate(-11)">
      <circle r="564" stroke="#0c1a2a" stroke-width="31"/>
      <circle r="536" stroke="#0a1825" stroke-width="5"/>
      <circle r="534" stroke="#f3ba86" stroke-width=".9"/>
      ${Array.from(
        { length: 38 },
        (_, i) => `<g transform="rotate(${(i - 19) * 1.7}) translate(0 -564)">
        <path d="M-8 -18h16V13L-8 9ZM-8 12L8 28H5L-8 16Z" fill="${i % 3 ? '#142638' : '#0e1d31'}"/>
        <path stroke="#e1976a" stroke-width="1" d="M-7 13H6"/>
        ${i % 4 ? '' : `<path fill="#101e2a" d="M-11 -40H9V26H3L0 56 -3 26H-10Z"/><path stroke="#7797ad" stroke-width=".8" d="M-9 -38H6M0 -40V-65"/><circle cy="18" r="1.75" fill="#ffb565"/>`}
      </g>`,
      ).join('')}
      <path fill="#081623" d="M-31 -613H30L38 -576V-533L13 -520L6 -465L0 -448L-5 -465L-14 -520L-36 -533V-579Z"/>
      <path fill="#20374a" d="M0 -608H28L34 -579V-539L10 -523L2 -501Z"/>
      <circle class="nr-beacon" cy="-450" r="3.2" fill="#ffd898"/><path stroke="#ffc88e" stroke-width="1.2" d="M34 -541L10 -523L2 -489M-5 -546h10m-10 5h10"/>
      <path stroke="#121c2c" d="M0 -610V-674M-13 -610V-643M12 -610V-657"/>
      </g>
    </g>
    <path d="M20 240H186M294 240H460M240 20V186M240 294V460" stroke="#cdefff" opacity=".48" stroke-width="1"/>
    <circle cx="240" cy="240" r="33" stroke="#e7ffff" opacity=".48" stroke-width="1"/>
  </g>
  <circle cx="240" cy="240" r="226" stroke="#6a939f" stroke-width="2"/>
  <circle cx="240" cy="240" r="232" stroke="#c8b78e" stroke-dasharray="1 8"/>
  </svg>`
}

function plotting(route: boolean, chart: boolean, found: boolean) {
  return `<svg viewBox="0 0 420 360" role="img" aria-label="Regional tracking plot centred on Veyra">
  <g stroke="#325156" stroke-width="1">
  ${[44, 85, 127, 168].map((r) => `<circle cx="198" cy="182" r="${r}"/>`).join('')}
  <path d="M198 12V352M12 182H406M80 64L316 300M80 300L316 64"/>
  </g>
  <path d="M142 165l20-30 28 7 30-12 33 22-8 26 13 27-22 13-39-9-23 18-27-19 7-25Z" fill="#376767" stroke="#75aaa1"/>
  <path d="M167 162l10-16 7 7 8-12 13 21M177 186q18-13 35-4t-35 4" stroke="#b4dfca"/>
  <g font-family="monospace" font-size="12" fill="#b3d6ce" letter-spacing="2">
  <text x="151" y="247">VEYRA</text><text x="208" y="26">N</text>
  ${route ? '<path fill="none" d="M175 194H224L272 161H370" stroke="#ffca7d" stroke-dasharray="5 5"/><text x="272" y="149" fill="#ffca7d">OLD LINE</text>' : ''}
  ${chart ? '<path fill="none" d="M329 162Q302 185 343 239" stroke="#8dded5" stroke-dasharray="2 5"/><text x="345" y="264">17</text><circle cx="343" cy="239" fill="none" r="10" stroke="#a4f5e7"/>' : ''}
  ${found ? '<path d="M198 182L343 239" stroke="#ffd28b"/><circle cx="343" cy="239" r="4" fill="#ffd28b"/><text x="255" y="297" fill="#ffda94">EASTPORT</text>' : ''}
  </g></svg>`
}

export function northRidge(
  layer: HTMLElement,
  book: Journal,
  climate: Climate,
  cue: () => void,
  exit: () => void,
  play: () => boolean,
) {
  const panel = document.createElement('section')
  panel.id = 'north-ridge'
  panel.hidden = true
  panel.setAttribute('aria-label', 'North Ridge Observatory')
  layer.append(panel)
  function action(name: string, fn: () => void) {
    const button = document.createElement('button')
    button.className = 'mineral'
    button.textContent = name
    button.onclick = fn
    return button
  }
  function playButton() {
    const b = action('Play flute', () => {
      if (!play()) b.textContent = 'Stand on foot with tools away'
    })
    return b
  }
  function card(kind: keyof Ridge) {
    const el = document.createElement('article')
    el.className = 'entry transcript nr-card'
    el.dataset.ridge = kind
    const [title, detail] =
      kind === 'flute'
        ? ['Child’s flute', carving]
        : kind === 'eastport'
          ? ['Eastport · Fragment coordinates', fix]
          : [
              'Primary telescope',
              'Tracking restored. The last clear exposure is available at the instrument.',
            ]
    el.innerHTML =
      '<small>NORTH RIDGE　/　' +
      (kind === 'eastport' ? 'DESTINATION' : 'OBSERVATORY') +
      '</small><strong>' +
      title +
      '</strong>' +
      (kind === 'flute' ? flute : '') +
      '<p>' +
      detail +
      '</p>'
    if (kind === 'flute') el.append(playButton())
    return el
  }
  function open(kind: Instrument) {
    panel.hidden = false
    const { route, chart } = references(book)
    const { eastport, telescope } = book.ridge
    const live = climate.hour >= 4.75 && climate.hour < 6 && climate.weather === 'Clear'
    let art = '',
      label = '',
      title = '',
      content = '',
      button: HTMLButtonElement | undefined
    if (kind === 'flute') {
      book.recoverAtRidge('flute')
      art = flute
      label = 'Sleeping quarters　/　Recovered'
      title = 'A child’s flute'
      content =
        '<p>' +
        carving +
        '</p><p>The finger holes sit close together. There’s no name on the case.</p><p>Carry it with you. Press K on foot to play.</p>'
      button = playButton()
    } else if (kind === 'telescope') {
      if (telescope) {
        art = eyepiece()
        label = live ? 'Primary optics　/　Live' : 'Last clear exposure　/　05:12'
        title = 'HELIOS'
        content =
          '<p>The arc runs past both edges of the lens. A light blinks on its underside, far above the clouds.</p><p>The pointing drive is following the installation again. A second signal is moving much closer to the ground.</p><p>Compare the two at the tracking desk behind the telescope.</p>'
      } else {
        art =
          '<svg viewBox="0 0 400 360" role="img" aria-label="A loose drive pin between the brass rings"><g stroke="#83b3b3" stroke-width="3"><circle cx="200" cy="180" r="142"/><circle cx="200" cy="180" r="119" stroke-dasharray="3 10" stroke-width="16"/><circle cx="200" cy="180" r="97"/><path d="M58 180H342M200 38V322"/></g><circle cx="200" cy="180" r="35" fill="#121e27" stroke="#ffc072"/><g transform="translate(37 -31)"><circle cx="200" cy="180" r="27" fill="#e6a15f" stroke="#ffd48a"/><path stroke="#583a32" stroke-width="8" d="M189 191l22-22"/></g></svg>'
        label = 'Primary optics　/　Drive stalled'
        title = 'The loose pin'
        content =
          '<p>A brass pin has slipped out of the drive wheel. The socket beneath it is polished smooth.</p><p>The last target is still set.</p>'
        button = action('Reseat the pin', () => {
          book.recoverAtRidge('telescope')
          cue()
          open(kind)
        })
      }
    } else {
      art = plotting(!!route, !!chart, !!eastport)
      label = 'Tracking desk　/　' + (eastport ? 'Fix saved' : 'Ground return')
      if (eastport) {
        title = 'Eastport'
        content =
          '<p>The coastal terminus is still there. The station and the streets behind it are moving together, on a separate piece of land.</p>' +
          (book.tablets.has('02-C')
            ? '<p>Two places on the first train. Both tickets still have their tabs.</p>'
            : '') +
          '<p class="nr-fix">' +
          fix +
          '</p><p>Position relative to Veyra saved in Field notes.</p>'
      } else {
        title = 'A second signal'
        content =
          '<p>The receiver has a return below the orbital track. Two records could identify it.</p>' +
          '<p class="nr-row">' +
          (route ? route + ' → Eastport' : 'Find the coastal service at Veyra Transit Station.') +
          '</p>' +
          '<p class="nr-row">' +
          (chart
            ? chart + ' → 17'
            : 'Look for a monitoring reference at the Botanical Institute or in the photographer’s darkroom.') +
          '</p>' +
          (telescope ? '' : '<p>The primary drive has stopped. Check the telescope under the split arch.</p>')
        if (telescope && chart && route)
          button = action('Match the coast line to trace 17', () => {
            book.recoverAtRidge('eastport')
            cue()
            open(kind)
          })
      }
    }
    panel.innerHTML =
      '<div class="nr-art">' +
      art +
      '</div><div class="nr-copy"><small>NORTH RIDGE　 /　 OBSERVATORY</small><h2>' +
      title +
      '</h2><b>' +
      label +
      '</b>' +
      content +
      '</div>'
    const copy = panel.querySelector('.nr-copy')!
    if (button) copy.append(button)
    copy.append(action('Esc　Return', exit))
    panel.scrollTop = 0
  }
  return {
    card,
    open,
    close() {
      panel.hidden = true
      panel.replaceChildren()
    },
    get visible() {
      return !panel.hidden
    },
  }
}
