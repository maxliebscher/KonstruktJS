import * as F from 'konstruktjs/facade'

/** A made-up gothic bay that shows the pointed parts of the facade module. */
export function gothicBay() {
  const m = new F.FacadeMesh(), f = new F.Frame([-4.5, 0], [4.5, 0]), c = 4.5
  const low = [1.6, 7.4].map(s => ({ s, y: 1.1, w: 1.1, h: 2.6, head: 'pointed' })), door = { s: c, y: .1, w: 1.7, h: 3.6, head: 'ogee', rise: 1.5 }
  const side = [1.2, 7.8].map(s => ({ s, y: 5.2, w: .95, h: 2.7, head: 'trefoil' })), row = { y: 5.1, spring: 1.7, rise: .75, top: 3.3, lights: 4, a: 2.4, b: 6.6 }
  const recess = [[row.a, row.y], [row.b, row.y], [row.b, row.y + row.top], [row.a, row.y + row.top]]
  m.face(f, [[0, 0], [9, 0], [9, 9.6], [0, 9.6]], 'stone', { holes: [...low, ...side, door].map(F.openingOutline).concat([recess]), reveal: .3 })
  for (const o of [...low, ...side]) { F.windowLights(m, f, o, { cols: 2, rows: [.6], bars: 0, curtain: null }); F.hoodMould(m, f, { ...o, head: 'ogee', rise: 1.25, h: o.h + .3 }, { drop: .1 }); F.ledge(m, f, o.s - .8, o.s + .8, o.y - .16, F.profiles.sill()) }
  m.face(f, F.openingOutline(door), 'wood', { d: -.28 }); F.hoodMould(m, f, door, { width: .22, depth: .16, drop: .3 })
  for (const s of [c - 1.05, c + 1.05]) F.colonnette(m, f.at(s, .1, .12), { height: 2.3, radius: .1, twist: .55 })
  F.tracery(m, f, row.a, row.b, row.y, row); m.face(f, recess, 'room', { d: -.29 })
  F.billets(m, f, [[row.a - .14, row.y], [row.a - .14, row.y + row.top + .14], [row.b + .14, row.y + row.top + .14], [row.b + .14, row.y]])
  F.balcony(m, f, 2.1, 6.9, 5.1)
  const eaves = [[-4.5, -3], [-4.5, 0], [4.5, 0], [4.5, -3]]
  m.run(eaves, F.profiles.base(.1, .5), 'plinth'); m.run(eaves, F.profiles.cornice(.45, .55), 'stone', { y: 9.1 })
  F.dentils(m, f, 0, 9, 9.13, { console: true, pitch: .4, height: .28, depth: .3 })
  F.piercedParapet(m, f, 0, 9, 9.7, { height: .75, d: .2 })
  const g = new F.Frame([5.6, 1], [11.6, 1])
  F.tracery(m, g, 0, 6, 0, { lights: 3, spring: 1.8, rise: 1.5, top: 5, head: 'pointed', foils: 'above', shaft: .11, thickness: .3 })
  F.piercedParapet(m, g, 0, 3, 5, { motif: 'quatrefoil', d: -.15 }); F.piercedParapet(m, g, 3, 6, 5, { motif: 'trefoil', d: -.15 })
  return m
}
