// Three prints from the same fixed camera. Only the timer hand moves.
export function contactSheet() {
  const strip = document.createElement('div')
  const frames = [0, 18, 36]
    .map(
      (second, i) => `
    <g transform="translate(${i * 116 + 7} 6)">
      <rect width="110" height="145" fill="#21252b"/>
      <path d="M5 6H106 M5 138H106" stroke="#ead9b2" stroke-width="5" stroke-dasharray="6 6"/>
      <rect x="5" y="13" width="100" height="100" fill="#a6bcb0"/>
      <path d="M5 86L36 58 56 79 91 48 105 64V99H5Z" fill="#739188"/>
      <path d="M5 14H104 M15 13V98 M87 13V98 M5 62H105" stroke="#f7e8bf" stroke-width="5"/>
      <path d="M88 63H73V57" fill="none" stroke="#443e36" stroke-width="4"/>
      <path d="M5 93H105V113H5Z" fill="#62473c"/>
      <path d="M17 84Q29 35 48 52L51 63Q36 64 17 84M30 69Q21 52 6 50V66Q17 65 30 69" fill="#274742"/>
      <path d="M68 63Q50 59 66 36Q80 48 68 63" fill="#b64424"/>
      <path d="M66 43L68 67" stroke="#f6ce7a" stroke-width="1.7"/>
      <path d="M7 78H43L39 102H12Z" fill="#a75a37"/>
      <rect x="6" y="76" width="38" height="6" fill="#e1995d"/>
      <circle cx="76" cy="90" r="18" fill="#f6e4bd" stroke="#31393c" stroke-width="4"/>
      <path d="M76 74v4M76 102v4M60 90h4M88 90h4" stroke="#31393c" stroke-width="2"/>
      <path transform="rotate(${6 * second} 76 90)" d="M76 94V76" stroke="#b12817" stroke-width="2.5"/>
      <text x="55" y="129" text-anchor="middle" font-size="15" fill="#f4c077" font-family="monospace">+${second.toString().padStart(2, '0')} s</text>
    </g>`,
    )
    .join('')
  strip.innerHTML = `<svg class="contact-sheet" viewBox="0 0 356 157" role="img" aria-label="At zero, eighteen and thirty-six seconds, the timer advances while a detached leaf stays level with the window catch"><rect width="356" height="157" fill="#f0dbad"/>${frames}</svg>`
  return strip
}
