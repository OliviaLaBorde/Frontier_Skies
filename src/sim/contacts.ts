import type { Structures } from '../build/structures.ts'
export type Obstacle = {
  mineral?: boolean
  x: number
  y: number
  z: number
  radius: number
  height: number
  trunk: boolean
}
type Walker = { x: number; z: number; y: number }

// A local broad phase, independent of Babylon meshes. Short rocks are
// walkable caps. Slide around trunks and rocks higher than a step.
export class Contacts {
  structures?: Structures
  private cells = new Map<number, Obstacle[]>()
  clear() {
    this.cells.clear()
  }
  add(obstacle: Obstacle) {
    const key = Math.floor(obstacle.x / 8) + Math.floor(obstacle.z / 8) * 1024
    if (!this.cells.has(key)) this.cells.set(key, [])
    this.cells.get(key)!.push(obstacle)
  }
  nearby(x: number, z: number, visit: (item: Obstacle) => void, cells = 1) {
    const cx = Math.floor(x / 8),
      cz = Math.floor(z / 8)
    for (let i = cx - cells; i <= cx + cells; i++)
      for (let j = cz - cells; j <= cz + cells; j++) this.cells.get(i + j * 1024)?.forEach(visit)
  }
  resolve(player: Walker, feet: number) {
    let support = -Infinity
    const cx = Math.floor(player.x / 8),
      cz = Math.floor(player.z / 8)
    for (let z = cz - 1; z <= cz + 1; z++)
      for (let x = cx - 1; x <= cx + 1; x++) {
        const list = this.cells.get(x + z * 1024)
        if (!list) continue
        for (const item of list) {
          const dx = player.x - item.x,
            dz = player.z - item.z
          const limit = item.radius + 0.29
          const d2 = dx * dx + dz * dz
          if (d2 >= limit * limit || player.y < item.y - (item.trunk || item.mineral ? 0.18 : item.height))
            continue
          const d = Math.sqrt(d2)
          const top = item.y + item.height * (item.trunk ? 1 : Math.sqrt(Math.max(0, 1 - (d / limit) ** 4)))
          if (feet + 0.36 >= top) {
            if (!item.trunk) support = Math.max(support, top)
            continue
          }
          player.x = item.x + limit * (d ? dx / d : 1)
          player.z = item.z + limit * (d ? dz / d : 0)
        }
      }
    return support
  }
}
