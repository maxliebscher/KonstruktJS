import * as F from 'konstruktjs/facade'

/** A made-up wall with carved foliage, wreaths, a coat of arms, strapwork panels and scale fields. */
export function carvedBay() {
  const m = new F.FacadeMesh(), f = new F.Frame([-5, 0], [5, 0]), arch = { s: 5, y: 0, w: 2.4, h: 3.4, head: 'round' }, spring = arch.y + arch.h - arch.w / 2
  m.face(f, [[0, 0], [10, 0], [10, 8.4], [0, 8.4]], 'brick', { holes: [F.openingOutline(arch)], reveal: .4, revealZone: 'stone' })
  m.face(f, F.openingOutline(arch), 'wood', { d: -.4 }); F.surround(m, f, arch, { width: .2, depth: .08 })
  // Field over the arch with foliage in both corners
  const R = arch.w / 2 + .2, field = [[3.1, spring], [5 - R, spring], ...F.arc(5, spring, R - .06, Math.PI, 0, 32), [6.9, spring], [6.9, 4], [3.1, 4]]
  m.slab(f, field, 0, .05, 'stone'); F.spandrelLeaves(m, f, 5, spring, R, 3.1, 6.9, 4, { d: .05, low: spring + .1 })
  m.box(f, 0, 10, 4.05, 4.75, 0, .08, 'stone'); F.ledge(m, f, 0, 10, 4.75, F.profiles.string(.16, .16)); F.ledge(m, f, 0, 10, 4, F.profiles.string(.1, .12))
  F.rinceau(m, f, .2, 9.8, 4.1, 4.7, { d: .08 })
  F.achievement(m, f, 5, 6.55, 2.6, 3)
  F.strapFrame(m, f, 2, 6.3, 1.8, 1.9, { field: 'stone' }); F.headMedallion(m, f, 2, 6.3, .5, { d: .02 })
  F.strapFrame(m, f, 8, 6.3, 1.5, 2, { oval: true, field: 'stone' }); F.curl(m, f, 8, 6.3, .38, 0, 1, { d: .02 })
  for (const s of [1.5, 8.5]) { m.box(f, s - .8, s + .8, 1.9, 3.5, 0, .06, 'stone'); F.wreath(m, f, s, 2.7, .62, { d: .06 }); F.lobedShell(m, f, s, 3.55, .42, { d: 0 }) }
  const g = f.out(.3)
  for (const [a, b] of [[.3, 2.7], [7.3, 9.7]]) { m.box(g, a - .15, b + .15, 0, .3, -.3, .15, 'plinth'); F.scales(m, g, a, b, .3, 1.1, { cols: 4 }); m.box(g, a - .15, b + .15, 1.1, 1.25, -.12, .12, 'stone'); for (const s of [a - .08, b + .08]) m.box(g, s - .08, s + .08, .3, 1.1, -.1, .1, 'stone') }
  F.vine(m, f, [[3.45, .2], [3.3, .6], [3.5, 1.1], [3.4, 1.6]], { size: .2 }); F.vine(m, f, [[6.55, .2], [6.7, .6], [6.5, 1.1], [6.6, 1.6]], { size: .2, scroll: -1 })
  F.ledge(m, f, 0, 10, 8.4, F.profiles.cornice(.35, .4))
  return m
}
