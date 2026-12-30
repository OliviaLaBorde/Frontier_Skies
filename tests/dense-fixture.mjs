export async function outpost() {
  const { furnished } = await import('/src/build/furniture/rooms.ts')
  const list = []
  for (let k = -2; k <= 2; k++)
    for (let j = 0; j < 2; j++)
      list.push(
        ...furnished(
          j ? 'observatory' : 'retreat',
          { x: 180 + k * 20, y: 3 + j * 4, z: 791 + j * 20 },
          0,
          1,
          {},
        ),
      )
  window.project.edit([], list)
}

export async function lamps() {
  const { part } = await import('/src/build/parts.ts')
  const list = []
  for (let k = -6; k <= 6; k++)
    for (let j = 0; j < 5; j++) list.push({ ...part('floorLamp', 180 + k * 3, 3, 774 + j * 3), active: true })
  window.project.edit([], list)
}

export async function litCave() {
  const { store, patches } = window.sim
  const bounds = store.mine.stamp({ x: -646, y: 42, z: -815 }, 10, false, 38)
  store.mine.finish()
  patches.update(bounds.bounds)
  const { part } = await import('/src/build/parts.ts')
  const lamps = []
  for (let k = -3; k <= 3; k++)
    for (let j = -2; j <= 2; j++)
      lamps.push({ ...part('floorLamp', -646 + k * 2, 38, -815 + j * 2), active: true })
  window.project.edit([], lamps)
}
