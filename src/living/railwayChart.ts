import type { Formation } from '../world/formation'

// Place the old route diagram beside the current north-up atlas. Only the
// surviving landscape has coordinates. The off-island services are schematic.
export function railwayChart(plan: Formation) {
  const rail = plan.traces?.find((t) => t.kind === 'rail')
  const ridge = plan.traces?.find((t) => t.kind === 'observatory')
  const lake = plan.lakes[0]
  const chart = document.createElement('div')
  const point = (p: { x: number; z: number }) => [117 + p.x * 0.048, 113 - p.z * 0.048] as const
  let landmarks = ''
  if (rail && lake) {
    const [x, y] = point(rail),
      [u, v] = point(lake)
    const [a, c] = point(ridge ?? rail)
    landmarks = `
      <circle cx="${u}" cy="${v}" r="${Math.max(7, lake.radius * 0.048)}" fill="#83bcc2"/>
      ${ridge ? `<path d="M${a - 13} ${c + 6}l8 -14 5 8 5 -11 10 17Z" fill="#819279"/>` : ''}
      <path d="M12 62 H${x / 2} L${x} ${y} H222" stroke="#257b8b" stroke-width="4" fill="none"/>
      <path d="M${x} ${y} L147 190 V202" fill="none" stroke="#b95235" stroke-width="4"/>
      <circle cx="${x}" cy="${y}" r="6" fill="#ffce71" stroke="#203840" stroke-width="3"/>
      <text x="${x}" y="${y > 95 ? y - 12 : y + 21}" text-anchor="middle" font-weight="bold" stroke="#f2e4c3" stroke-width="3" paint-order="stroke">Veyra</text>`
  }
  chart.innerHTML = `<svg viewBox="0 0 364 218" role="img" aria-label="Veyra railway diagram with surviving landmarks and three regional services" class="railway-chart">
    <rect width="364" height="218" fill="#f2e4c3"/>
    <g fill="#203840" font-size="13" font-family="sans-serif">
      <text x="14" y="22" font-weight="bold" letter-spacing="2">VEYRA  /  07</text>
      <path d="M211 28v-19l-5 9h10l-5 -9" stroke="#203840" fill="none"/><text x="190" y="21">N</text>
      <path d="M233 9V209" stroke="#c5af86"/>
      ${landmarks}
      <text x="244" y="24" font-weight="bold">COAST LINE</text>
      <text x="244" y="44">Eastport</text><text x="244" y="62">Halden</text>
      <text x="244" y="91" font-weight="bold" fill="#a94832">SOUTH LINE</text>
      <text x="244" y="111">Southern Capital</text>
      <circle cx="250" cy="151" r="6" fill="#83bcc2"/><text x="263" y="155">Lake</text>
      <path d="M243 179l7 -13 7 13Z" fill="#819279"/><text x="263" y="178">North Ridge</text>
      <text x="244" y="201" font-size="11">Diagram only</text>
    </g></svg>`
  return chart
}
