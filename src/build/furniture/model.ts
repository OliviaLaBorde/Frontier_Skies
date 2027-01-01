import { discovery } from './discovery'
import type { Geometry } from '../../render/geometry'
import type { Part } from '../parts'
import { furnishing, stock } from './inventory'
import { studio } from './studio'
import { home } from './home'
import { galley } from './galley'
import { research } from './research'
import { industrial } from './industrial'
import { personal } from './personal'
import { decor } from './decor'
const renderers = {
  Home: home,
  'Galley & bath': galley,
  Research: research,
  Industrial: industrial,
  Personal: personal,
  Decor: decor,
  Discoveries: discovery,
}
export function furnish(g: Geometry, p: Part) {
  if (!furnishing(p.kind)) return false
  renderers[stock[p.kind].group](studio(g, p, p.kind))
  return true
}
