import * as F from 'konstruktjs/facade'

/** A rusticated gateway between two walls: cushions with wedge stones, quarry-faced blocks round a window, hipped stones and smooth ashlar on top. */
export function masonryBay() {
  const m = new F.FacadeMesh(), f = new F.Frame([-5.5, 0], [5.5, 0]), gate = { s: 5.5, y: -1, w: 2.4, h: 4.1, head: 'round' }, light = { s: 1.6, y: 1.35, w: 1, h: 1.4, head: 'segment', rise: .22 }
  const levels = [0, .5, .95, 1.4, 1.85, 2.3, 2.75, 3.2, 3.6, 4], back = -.45, hole = o => F.openingOutline({ ...o, y: Math.max(o.y, 0), h: o.h - Math.max(0, -o.y) })
  m.slab(f, [[0, 0], [11, 0], [11, 5.2], [0, 5.2]], back, -.05, 'mortar', { holes: [hole({ ...gate, w: 2.5, h: 4.15 }), hole({ ...light, w: 1.06, h: 1.45 })] })
  const lay = (s0, s1, options, look) => F.layStones(m, f, F.planCourses({ s0, s1, levels, joint: .006, ...options }), { d0: -.1, zone: 'ashlar', ...look })
  // the ring of the gate reaches up to a bed joint; the courses leave room for it
  const ring = { s: 5.5, y: -1, w: 3.7, h: 4.75, head: 'round' }
  lay(3.2, 7.8, { length: .75, openings: [ring], seed: 4 }, { d1: .09, dress: 'cushion' })
  F.layStones(m, f, F.planVoussoirs({ s: 5.5, y: 1.9, r0: 1.2, r1: 1.84, count: 11, joint: .006 }), { d0: -.3, d1: .12, dress: 'cushion', zone: 'ashlar' })
  for (const [s0, s1] of [[3.66, 4.3], [6.7, 7.34]]) F.layStones(m, f, F.planCourses({ s0, s1, levels: [0, .5, .95, 1.4, 1.9], length: 9, joint: .006 }), { d0: -.3, d1: .12, dress: 'cushion', zone: 'ashlar' })
  lay(0, 3.2, { length: .8, openings: [light], seed: 7 }, { d1: .06, dress: 'boss' })
  lay(7.8, 11, { length: .8, bond: .5, vary: 0, seed: 9 }, { d1: .13, dress: 'diamond', rise: .13, margin: .03 })
  lay(0, 11, { levels: [4, 4.3, 4.6, 4.9, 5.2], length: .9, seed: 2 }, { tone: .22 })
  m.run([[-5.5, -.45], [-5.5, 0], [5.5, 0], [5.5, -.45]], F.profiles.cornice(.3, .4), 'stone', { y: 5.2 })
  F.ledge(m, f, 0, 11, 3.9, F.profiles.string(.16, .16), 'stone', .06)
  F.ledge(m, f, light.s - .75, light.s + .75, light.y - .13, F.profiles.sill(.12, .14), 'stone', .05); F.windowLights(m, f, light, { cols: 2, rows: [.8], d: -.2 })
  return m
}
export function masonryFinishes() {
  const ashlar = F.createFacadeFinishes({ stone: 0xc6b48f }).materials.stone, mortar = ashlar.clone(); ashlar.vertexColors = true; mortar.color.set(0x8d8778); mortar.name = 'mortar'
  return { ashlar, mortar }
}
