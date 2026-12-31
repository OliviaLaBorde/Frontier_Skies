import { cutOptions, angles, cutPanel, display } from './cutPanel'
import { recipes } from './recipes'
import { solidBrush } from './refine'
import type { Grounds } from './grounds'
import { paintStep, paintPercent } from './pigment'
import { filters } from './landscape'
import { spadeDepth } from './glasshouse'
import type { drill } from './drill'
import './terrain.css'
import { tools, type Brush, type Tool } from './field'
const labels = [
  ['M2 18h20M4 14l8-8 8 8M12 6v9', 'Build a mound or ridge'],
  ['M2 6h20M4 10l8 8 8-8M12 18V9', 'Lower surface · 8 for tunnels'],
  ['M2 18l5-6h10l5 6M3 7h18', 'Match a reference height'],
  ['M2 15Q7 9 12 13T22 10M2 9Q7 3 12 7T22 4', 'Soften rough edges'],
  ['M3 18L21 6M3 14v4h4M17 6h4v4', 'Connect two elevations'],
  ['M2 19h6v-5h6V9h6V5', 'Cut steps into slopes'],
  ['M4 11a8 8 0 1 1 2 7M4 5v6h6', 'Recover original terrain'],
  ['M2 20V12a10 10 0 0 1 20 0v8h-4v-8a6 6 0 0 0-12 0v8ZM9 20h6M12 9v6m-3-3h6', 'Carve tunnels and chambers'],
  ['M3 4h16v6H3zM19 7h3v6H12v3M10 16h4v6h-4z', 'Blend ground materials'],
  ['M9 2 3 11h3l-4 6h14l-4-6h3zM9 17v5m7-14 6 6m0-6-6 6', 'Fell trees and break rocks'],
]
const icon = (i: number) => '<svg viewBox="0 0 24 24"><path d="' + labels[i][0] + '"/></svg>'
export function panel(
  brush: Brush,
  select: (tool: Tool) => void,
  back: () => void,
  demo: (meadow: boolean) => void,
  rock: ReturnType<typeof drill>,
  site: Grounds,
) {
  const root = document.createElement('div')
  root.id = 'terraform'
  root.innerHTML = `
 <div id="tf-panel" class="glass">
 <div class="tf-title">Terraform <span id="tf-grid"></span></div>
 <strong id="tf-tool"></strong>
 <div id="tf-scale"></div>
 <div id="tf-guide"></div>
 <div id="tf-work"></div><div id="tf-history"></div>
 </div>
 <div id="tf-focus" class="glass"></div>
 <div id="tf-bar">
 <div class="tf-rail glass">${tools.map((tool, i) => '<div><i>' + ((i + 1) % 10) + '</i>' + icon(i) + tool + '</div>').join('')}</div>
 <div class="tf-tips" id="tf-tips"></div>
 </div>
 <div id="tf-study" class="glass" hidden>
 <div class="tf-title">Bore study　 /　 0.5 m samples　 /　 Preview only</div>
 <div id="tf-data"></div>
 I change view　 ·　 L torch　 ·　 V return
 </div>
 <div id="tf-menu" hidden>
 <section role="dialog" aria-label="Terrain tools">
 <div class="tf-title">Frontier　 /　 Earthworks</div>
 <h2>Terrain tools</h2>
 <div class="tf-cols">
 <div id="tf-choices">${tools.map((tool, i) => '<button>' + icon(i) + '<span><b>' + tool + '</b>' + labels[i][1] + '</span><kbd>' + ((i + 1) % 10) + '</kbd></button>').join('')}</div>
 <div>
 <div id="tf-picks" hidden>
 <div class="tf-title" id="tf-heading"></div>
 <div id="tf-materials" class="${site.alien ? 'alien' : ''}">
    ${site.materials.map((name, i) => (i === 5 ? '<div class="tf-title">Bioluminescence · 3D</div>' : '') + '<button><i class="surface s' + i + '"></i>' + name + '</button>').join('')}</div>
 <div id="tf-filters">${filters.map((name, i) => '<button>' + name + '</button>').join('')}</div>
 <div id="tf-modes"><button></button><button></button></div>
 </div>
 ${cutOptions}
 <div class="tf-title">Brush profile</div>
 ${['Radius', 'Strength', 'Hardness'].map((s, i) => '<label><span>' + s + '</span><b></b><input type="range" min="' + [2, 10, 0][i] + '" max="' + [32, 100, 95][i] + '" step="' + [1, 5, 5][i] + '"></label>').join('')}
 ${angles}
 <div class="tf-help" id="tf-help">R　 Round / square　　 G　 Snap to 4 m<br>C　 Sample level　　　 ±　 Adjust level or step<br>Ctrl Z / Y　 Undo / redo　　 Esc　 Cancel</div>
 <div class="tf-demo">
 <div class="tf-title">Tunnel guide　 /　 8</div>
 <p>Hold to dig. G cuts a flat floor. For a temporary preview, inspect a sample bore below.</p>
 <button id="tf-meadow">Preview meadow</button><button id="tf-here">At aim · V</button>
 </div>
 </div></div>
 <button id="tf-resume">Return to terrain　 Tab</button>
 </section></div>`
  document.body.append(root)
  const el = (id: string) => root.querySelector<HTMLElement>('#tf-' + id)!
  const buttons = [...el('choices').querySelectorAll('button')]
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        select(tools[i])
        if (site.active() || tools[i] === 'Excavate') menu(true)
        else back()
      }),
  )
  const mats = [...el('materials').querySelectorAll('button')]
  const kinds = [...el('filters').querySelectorAll('button')]
  const modes = [...el('modes').querySelectorAll('button')]
  function choose(change: () => void) {
    site.reset()
    change()
    profile()
  }
  mats.forEach((b, i) => (b.onclick = () => choose(() => site.chooseMaterial(i))))
  kinds.forEach(
    (b, i) =>
      (b.onclick = () =>
        choose(() => {
          site.clear.filter = i
          if (i === 4) site.clear.area = true
        })),
  )
  modes.forEach(
    (b, i) =>
      (b.onclick = () =>
        choose(() => {
          if (brush.tool === 'Paint') site.paint.line = !!i
          else {
            site.clear.area = !!i
            if (!i && site.clear.filter === 4) site.clear.filter = 0
          }
        })),
  )
  const sliders = [...root.querySelectorAll('input')].slice(0, 3)
  const cut = cutPanel(root, rock, profile)
  const recipesPanel = recipes(root, brush, site, rock, profile)
  function profile() {
    recipesPanel()
    const mine = brush.tool === 'Excavate'
    const paint = brush.tool === 'Paint'
    el('picks').hidden = !site.active()
    root.querySelector<HTMLElement>('.tf-demo')!.hidden =
      site.active() || (mine && rock.settings.name !== 'Drill')
    sliders.forEach((s, i) => {
      s.parentElement!.hidden = false
      s.parentElement!.querySelector('span')!.textContent = ['Radius', 'Strength', 'Hardness'][i]
    })
    cut(mine, sliders)
    if (mine) return
    sliders[2].min = '0'
    sliders[2].max = '95'
    sliders[2].step = '5'
    if (site.active()) {
      const { clear, paint: p } = site
      el('heading').textContent = paint ? (site.alien ? 'Aether ground' : 'Ground') : 'Clear filter'
      el('materials').hidden = !paint
      el('filters').hidden = paint
      mats.forEach((b, i) =>
        b.classList.toggle(
          'selected',
          p.parts.length ? !!p.parts[i - (site.glowing() ? 5 : 0)] : p.material === i,
        ),
      )
      kinds.forEach((b, i) => b.classList.toggle('selected', clear.filter === i))
      modes.forEach((b, i) => {
        b.textContent = (paint ? ['Free paint', 'Straight path'] : ['Single object', 'Area brush'])[i]
        b.classList.toggle('selected', !!i === (paint ? p.line : clear.area))
      })
      el('help').innerHTML = paint
        ? site.glowing()
          ? 'C　Pattern　 ·　 Shift C　Ground　 ·　 G　Path<br>R　Shape　 ·　 Right click erase<br>Shift + wheel　Strength　 ·　 Alt　Core'
          : 'C　Material　 ·　 Shift C　Glow　 ·　 G　Path<br>R　Shape　 ·　 Right click erase<br>Shift + wheel　Strength　 ·　 Alt　Core'
        : 'C　Cycle filters　 ·　 G　Single / area<br>Right click to restore original objects<br>Ctrl Z / Y　Landscape history'
      sliders[1].parentElement!.querySelector('span')!.textContent = 'Strength'
      sliders.forEach((s, i) => {
        const v = [paint ? p.radius : clear.radius, paintPercent(p.strength), Math.round(p.hardness * 100)][i]
        s.min = String([1, paintStep, 0][i])
        s.step = String([paint ? 0.5 : 1, paintStep, 5][i])
        s.max = String([paint ? (site.glowing() ? 8 : 24) : 20, 100, 95][i])
        s.value = String(v)
        s.parentElement!.hidden = !paint && i !== 0
        s.previousElementSibling!.textContent = i ? v + '%' : v.toFixed(paint ? 1 : 0) + ' m'
      })
      return
    }
    el('help').innerHTML =
      'R　 Round / square　　 G　 Snap to 4 m<br>C　 Sample level　　　 ±　 Adjust level or step<br>Ctrl Z / Y　 Undo / redo　　 Esc　 Cancel'
    ;[brush.radius, brush.strength * 100, brush.hardness * 100].forEach((v, i) => {
      const s = sliders[i]
      s.min = String([2, 10, 0][i])
      s.max = String([32, 100, 95][i])
      s.step = i ? '5' : '1'
      s.value = String(v)
      s.previousElementSibling!.textContent = Math.round(v) + (i ? '%' : ' m')
    })
  }
  sliders.forEach(
    (s, i) =>
      (s.oninput = () => {
        if (brush.tool === 'Paint')
          site.paint[(['radius', 'strength', 'hardness'] as const)[i]] = s.valueAsNumber / (i ? 100 : 1)
        else if (brush.tool === 'Clear') {
          site.clear.radius = s.valueAsNumber
          site.clear.area = true
        } else if (brush.tool === 'Excavate') {
          if (rock.preset) rock.align('Level')
          const b = rock.settings,
            v = s.valueAsNumber
          if (i === 0) rock.resize(b.name === 'Box' ? v / 2 : v)
          else if (i === 2) {
            if (b.name === 'Box') b.height = v
            else b.offset = v
          } else if (b.name === 'Drill') rock.depth(v)
          else if (solidBrush(b.name)) b.length = v
          else b.strength = v / 100
        } else brush[(['radius', 'strength', 'hardness'] as const)[i]] = s.valueAsNumber / (i ? 100 : 1)
        profile()
      }),
  )
  el('resume').onclick = back
  el('meadow').onclick = () => demo(true)
  el('here').onclick = () => demo(false)
  const bar = [...root.querySelectorAll('.tf-rail div')]
  const nodes = new Map<string, HTMLElement>()
  function write(id: string, s: string) {
    let node = nodes.get(id)
    if (!node) nodes.set(id, (node = el(id)))
    if (node.textContent !== s) node.textContent = s
  }
  function menu(open: boolean) {
    el('menu').hidden = !open
    document.body.classList.toggle('earth-menu', open)
    if (open) {
      profile()
      buttons.forEach((b, i) => b.classList.toggle('chosen', tools[i] === brush.tool))
    }
  }
  const focus = el('focus')
  function render(
    tool: Tool,
    grid: boolean,
    guide: string,
    reading: string,
    history: string,
    invalid: boolean,
    study: string,
    work = '',
    backfill = false,
    landscape?: ReturnType<Grounds['update']>,
    spade?: number,
  ) {
    el('study').hidden = !study
    root.classList.toggle('inspecting', !!study)
    if (study) {
      write('data', study)
      return
    }
    bar.forEach((b, i) => b.classList.toggle('chosen', tools[i] === tool))
    const mine = tool === 'Excavate'
    root.classList.toggle('filling', tool === 'Clear' || (mine && backfill))
    if (!mine || rock.settings.name === 'Drill') write('guide', guide)
    write('history', history)
    write('work', work)
    write('focus', mine && rock.locked ? 'Pinned · Z release · ' + reading : reading)
    focus.classList.toggle('bad', invalid)
    if (spade) {
      write('tool', 'Hand dig')
      write('grid', 'Site')
      write('scale', spade.toFixed(2) + ' m radius　/　' + spadeDepth + ' m layer')
      write('guide', 'Wheel radius · Hold to dig\nSweep along the soil edge')
      write('tips', 'Click to clear a layer　 ·　 Ctrl Z undo　 ·　 T exit')
      return
    }
    if (mine && rock.settings.name !== 'Drill') {
      const current = display(rock, backfill)
      write('tool', current.name)
      write('grid', current.grid)
      write('scale', current.scale)
      write('guide', current.guide)
      write('tips', current.tips)
      return
    }
    if (landscape) {
      write('tool', landscape.title)
      write('grid', landscape.mode)
      write('scale', landscape.scale)
      write('tips', landscape.tips + '　 ·　 Tab options　 ·　 T exit')
      return
    }
    write(
      'grid',
      mine
        ? rock.settings.level
          ? rock.height === undefined
            ? 'Floor'
            : 'Floor ' + rock.height.toFixed(1) + ' m'
          : '3D'
        : grid
          ? '4 m grid'
          : 'Free',
    )
    write('tool', mine && backfill ? 'Backfill' : tool)
    write(
      'scale',
      mine
        ? rock.settings.radius.toFixed(2) + ' m radius　/　' + rock.settings.depth.toFixed(2) + ' m depth'
        : (brush.square && tool !== 'Grade' ? 'Square' : 'Round') +
            '  /  ' +
            brush.radius +
            ' m  /  ' +
            Math.round(brush.strength * 100) +
            '% power  /  ' +
            Math.round(brush.hardness * 100) +
            '% core',
    )
    const action = mine
      ? backfill
        ? 'Cut'
        : 'Backfill'
      : tool === 'Grade'
        ? 'Cancel'
        : tool === 'Lower'
          ? 'Raise'
          : tool === 'Raise'
            ? 'Lower'
            : tool === 'Smooth'
              ? 'Restore'
              : 'Smooth'
    write(
      'tips',
      document.pointerLockElement
        ? (mine ? 'Hold to ' + (backfill ? 'fill' : 'cut') : 'Click apply') +
            '　 ·　 Right click ' +
            action.toLowerCase() +
            '　 ·　 ' +
            (mine ? '[ ] brushes　 ·　 Tab options' : 'Tab brushes') +
            '　 ·　 T exit'
        : 'Click to capture　 ·　 Enter apply　 ·　 Tab brushes　 ·　 T exit',
    )
  }
  return { render, menu }
}
