import { alignments, brushes, solidBrush, type BrushName } from './refine'
import type { drill } from './drill'

type Drill = ReturnType<typeof drill>
const help: Record<BrushName, string> = {
  Drill: 'Bore into any surface. Use G for a flat walking floor.',
  Smooth: 'Hold and sweep over rough excavated rock to soften ridges and hollows.',
  Flatten: 'Face a wall, floor or ceiling. Pin a reference with C. Mint cuts rock, amber fills hollows.',
  Polish: 'Light passes soften small ridges while preserving more of the original shape.',
  Box: 'Cut rectangular rooms. Level aligns the floor 1.73 m below eye height.',
  Cylinder: 'Cut round passages. Aim vertically for a shaft. Hold to extend along one axis.',
}
const symbols = [
  'M4 20V10a8 8 0 0 1 16 0v10h-4V10a4 4 0 0 0-8 0v10Z',
  'M2 16Q6 10 12 14T22 12M2 9Q6 3 12 7T22 5',
  'M2 16h20M5 11l5-6 3 4 2-2 4 4M3 20h18',
  'M2 18q5-3 10-1t10-1M11 3l2 5 5 2-5 2-2 4-2-4-5-2 5-2Z M19 3v4m-2-2h4',
  'M3 7l8-4 10 4v10l-8 4-10-4ZM3 7l10 4 8-4M13 11v10',
  'M4 7a8 4 0 0 1 16 0v10a8 4 0 0 1-16 0ZM4 7a8 4 0 0 0 16 0',
]
export const cutOptions = `<div id="tf-refine" hidden>
  <div class="tf-title">Excavation brushes</div>
  <div id="tf-shapes">${brushes.map((name, i) => '<button data-brush="' + name + '"><svg viewBox="0 0 24 24"><path d="' + symbols[i] + '"/></svg>' + name + '</button>').join('')}</div>
  <div id="tf-explain"></div>
  <div id="tf-axis">${alignments.map((name) => '<button data-axis="' + name + '">' + name + '</button>').join('')}</div>
</div>`
export const angles = `<div id="tf-angles" hidden>${['Heading', 'Elevation'].map((name, i) => '<label>' + name + '<b></b><input type="range" min="' + (i ? -90 : 0) + '" max="' + (i ? 90 : 359) + '" step="1"></label>').join('')}</div>`
export function cutPanel(root: HTMLElement, rock: Drill, update: () => void) {
  const find = (s: string) => root.querySelector<HTMLElement>('#tf-' + s)!
  const b = rock.settings
  const shapes = [...find('shapes').querySelectorAll('button')]
  const axes = [...find('axis').querySelectorAll('button')]
  const tilt = [...find('angles').querySelectorAll('input')]
  shapes.forEach(
    (button, i) =>
      (button.onclick = () => {
        rock.choose(brushes[i])
        update()
      }),
  )
  axes.forEach(
    (button, i) =>
      (button.onclick = () => {
        rock.align(alignments[i])
        update()
      }),
  )
  tilt.forEach(
    (s, i) =>
      (s.oninput = () => {
        rock.align('Custom')
        b[i ? 'tilt' : 'yaw'] = s.valueAsNumber
        update()
      }),
  )
  return (active: boolean, sliders: HTMLInputElement[]) => {
    const shape = solidBrush(b.name),
      flat = b.name === 'Flatten',
      round = b.name === 'Drill'
    find('refine').hidden = !active
    find('angles').hidden = !active || !(shape || flat) || b.align !== 'Custom'
    if (!active) return
    shapes.forEach((button, i) => button.setAttribute('aria-pressed', String(b.name === brushes[i])))
    axes.forEach((button, i) => button.setAttribute('aria-pressed', String(b.align === alignments[i])))
    find('axis').hidden = !shape && !flat
    const axisHelp = {
      Aim: 'Follow your view.',
      Level: flat ? 'Make an upright wall.' : 'Follow your heading on a horizontal axis.',
      Vertical: flat ? 'Look down for a floor, up for a ceiling.' : 'Look up or down for a vertical shaft.',
      Custom: 'Heading starts at north. Positive elevation points up.',
      Surface: 'Follow the direction into the rock face.',
    }
    find('explain').textContent =
      !shape && !flat
        ? help[b.name]
        : b.name === 'Box' && b.align === 'Level'
          ? help.Box
          : (flat ? 'C pins the plane. Mint cuts, amber fills. ' : 'Hold to extend. ') + axisHelp[b.align]
    tilt.forEach((s, i) => {
      s.value = String(i ? b.tilt : b.yaw)
      s.previousElementSibling!.textContent = s.value + '°'
    })
    function slider(i: number, name: string, min: number, max: number, step: number, v: number) {
      const s = sliders[i]
      s.parentElement!.querySelector('span')!.textContent = name
      s.min = String(min)
      s.max = String(max)
      s.step = String(step)
      s.value = String(v)
      s.previousElementSibling!.textContent = name === 'Strength' ? Math.round(v) + '%' : v.toFixed(2) + ' m'
    }
    slider(
      0,
      b.name === 'Box' ? 'Width' : 'Radius',
      b.name === 'Box' ? 2 : 1,
      b.name === 'Box' ? 16 : 8,
      b.name === 'Box' ? 0.5 : 0.25,
      b.name === 'Box' ? 2 * b.radius : b.radius,
    )
    if (round) slider(1, 'Depth into rock', 0, Math.floor(b.radius * 3) / 4, 0.25, b.depth)
    else if (shape) slider(1, 'Length', 1, 16, 0.5, b.length)
    else slider(1, 'Strength', 10, 100, 5, b.strength * 100)
    sliders[2].parentElement!.hidden = b.name !== 'Box' && !flat
    if (b.name === 'Box') slider(2, 'Height', 1, 12, 0.5, b.height)
    if (flat) slider(2, 'Plane offset', -1, 1, 0.1, b.offset)
    find('help').innerHTML = round
      ? 'Left cut　·　Right backfill　·　R reverse<br>K　Build cuts　　 G　Flat floor　　 C　New level'
      : shape
        ? 'K　Build cuts　·　G　Axis　·　Shift + wheel　Length<br>Right click　Backfill　·　R　Reverse'
        : flat
          ? 'G　Axis　　 C　Pin / release plane<br>Shift + wheel　Strength　·　±　Offset'
          : 'Wheel　Radius　　 Shift + wheel　Strength<br>Right click　Switch Smooth / Polish'
  }
}

export function display(rock: Drill, fill: boolean) {
  const b = rock.settings,
    box = b.name === 'Box',
    shape = solidBrush(b.name),
    flat = b.name === 'Flatten'
  const scale = box
    ? (b.radius * 2).toFixed(1) +
      ' × ' +
      b.height.toFixed(1) +
      ' × ' +
      b.length.toFixed(1) +
      ' m  /  W × H × L'
    : b.radius.toFixed(2) +
      ' m radius  /  ' +
      (shape ? b.length.toFixed(1) + ' m long' : Math.round(b.strength * 100) + '% power')
  const guide = shape
    ? 'Wheel ' +
      (box ? 'width' : 'radius') +
      '　·　Shift length' +
      (box ? '\nAlt height　·　G axis' : '\nG axis　·　R reverse')
    : 'Wheel radius　·　Shift power\n' +
      (flat
        ? 'C ' + (rock.pinned ? 'release' : 'pin') + '　·　G axis　·　± offset'
        : 'Right click for ' + (b.name === 'Smooth' ? 'Polish' : 'Smooth'))
  return {
    scale,
    guide: rock.preset
      ? 'K Next · Shift K ' + (rock.follow ? 'Cardinal' : 'Follow view') + '\nG Manual · R Reverse'
      : guide,
    grid: flat
      ? (rock.pinned ? 'Pinned' : b.align) + '  ' + (b.offset > 0 ? '+' : '') + b.offset.toFixed(1) + ' m'
      : shape
        ? rock.preset
          ? rock.follow
            ? 'Heading'
            : 'Cardinal'
          : b.align
        : 'Rock',
    name: (fill ? 'Fill · ' : '') + (rock.preset ?? b.name),
    tips:
      (shape
        ? fill
          ? 'Click to fill　 ·　 Right click to cut'
          : 'Hold to extend　 ·　 Right click to fill'
        : flat
          ? 'Hold to flatten'
          : 'Hold and sweep') + '　 ·　 K build cuts　 ·　 [ ] brushes　 ·　 Tab options　 ·　 T exit',
  }
}
