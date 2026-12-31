import './flight.css'
import type { Aircraft } from '../flight/aircraft'
import type { Explorer } from '../sim/explorer'

export function flightHUD(a: Aircraft, p: Explorer) {
  const nodes = Object.fromEntries(
    [
      'speed',
      'clearance',
      'climb',
      'thrust',
      'state',
      'aid',
      'context',
      'interact',
      'flight-note',
      'boresight',
      'target',
      'surface',
    ].map((id) => [id, document.getElementById(id)!]),
  )
  const write = (id: string, text: string) => {
    if (nodes[id].textContent !== text) nodes[id].textContent = text
  }
  let last = ''
  return () => {
    const body = document.body.classList
    body.toggle('flying', a.occupied)
    body.toggle('inside', a.occupied && a.cockpit && !a.survey)
    body.toggle('survey', a.survey)
    if (a.survey) {
      // Ten-metre circle on a horizontal surface through the skid datum.
      nodes.target.style.width = 1000 / (2 * Math.tan(0.6) * (9 + a.agl + a.config.gear)) + 'vh'
      nodes.target.classList.toggle('blocked', !!a.hazard)
      write(
        'surface',
        a.site +
          '   /   ' +
          Math.round((Math.hypot(a.groundPitch, a.groundRoll) * 180) / Math.PI) +
          '° grade',
      )
    }
    const near = !a.occupied && a.canBoard(p)
    body.toggle('boarding', near)
    write('interact', 'Board ' + a.config.name)
    write('flight-note', a.messageTime > 0 ? a.notice : '')
    if (!a.occupied) return
    const height = Math.max(0, a.agl)
    write('speed', String(Math.round(a.speed * 3.6)).padStart(3, '0'))
    write(
      'clearance',
      a.hazard === 'Open sky' ? '—' : height < 10 ? height.toFixed(1) : String(Math.round(height)),
    )
    write('climb', (a.vy >= 0.05 ? '+' : '') + (Math.abs(a.vy) < 0.05 ? '0.0' : a.vy.toFixed(1)))
    nodes.thrust.style.width = Math.round(a.thrust * 100) + '%'
    write('state', a.status + '  ·  ' + String(a.heading).padStart(3, '0') + '°')
    write(
      'aid',
      (a.precision ? 'Precision' : a.relaxed ? 'Relaxed' : a.assist) + '   /   ' + Math.round(a.y) + ' m ASL',
    )
    nodes.boresight.style.transform = 'rotate(' + a.roll * 57.2958 + 'deg)'
    const hint = a.grounded
      ? '<kbd>Space</kbd> Lift off <kbd>E</kbd> Exit'
      : a.landing
        ? (a.speed > 1 ? 'Braking' : height < 2 ? 'Settling' : a.deck ? 'Descending to deck' : 'Descending') +
          '　<kbd>G</kbd> Cancel'
        : a.speed > 7
          ? '<kbd>X</kbd> Air brake'
          : a.hazard
            ? '⚠ ' + a.hazard + ' · unsuitable'
            : '<kbd>G</kbd> Land here　<kbd>Q</kbd> Precision'
    if (hint !== last) {
      nodes.context.innerHTML = hint
      last = hint
    }
  }
}
