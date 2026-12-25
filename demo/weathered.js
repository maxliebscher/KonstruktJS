import * as F from 'konstruktjs/facade'

/** The same small front four times: fresh, after a century in the soot of a town, in a damp garden, and in plaster, which has no bedding. */
export function weatheredBay() {
  const m = new F.FacadeMesh()
  for (const [x, zone] of [[-5.4, 'fresh'], [-1.6, 'sooty'], [2.2, 'damp'], [6, 'plaster']]) {
    const f = new F.Frame([x, 0], [x + 3.2, 0]), o = { s: 1.6, y: 1.3, w: 1.1, h: 1.9, head: 'round' }
    m.face(f, [[0, 0], [3.2, 0], [3.2, 4.4], [0, 4.4]], zone, { holes: [F.openingOutline(o)], reveal: .22 }); m.box(f, 0, 3.2, 0, .5, 0, .1, zone); m.box(f, 0, 3.2, .5, 4.4, -.6, -.4, zone)
    F.surround(m, f, o, { sill: true, zone }); F.windowLights(m, f, o, { cols: 2, rows: [.72] }); F.pediment(m, f, 1.6, 3.35, 1.7, .4, { zone, depth: .22 }); F.ledge(m, f, 0, 3.2, 4.4, F.profiles.cornice(.35, .4), zone)
    F.balustrade(m, f, 0, 3.2, 4.8, { zone, height: .7 }); for (const s of [.32, 2.88]) F.column(m, f.at(s, .5, .02), { height: 3.9, radius: .15, zone, half: true })
  }
  return m
}
const ledges = [[4.42, .5, .8], [3.34, .35, .6], [1.12, .4, .7], [.5, .2, .4]]
// Uneven run-offs: balusters stand every 25 cm, the half columns are corners.
const runs = (x, seed) => ({ seed, places: Array.from({ length: 13 }, (_, i) => [x + .1 + i * .25, 4.8, 0]), corners: [[x + .32, 0], [x + 2.88, 0]] })
export const weatheredFinishes = (uneven = false) => ({
  fresh: F.createWeatheredStone({ stone: 0xcdbd98, moss: 0, contrast: .5, relief: .6 }),
  sooty: F.createWeatheredStone({ stone: 0xb9ab8c, moss: 0, ledges, high: [4.4, 0x9a917c], contrast: 1.2, runs: uneven && runs(-1.6, 2) }),
  damp: F.createWeatheredStone({ stone: 0xb3a88c, ledges: ledges.map(([y, r, k]) => [y, r, k * .6]), damp: [.5, 1.3], moss: .9, runs: uneven && runs(2.2, 4) }),
  plaster: F.createWeatheredStone({ stone: 0xc9bfa6, moss: 0, ledges, bedding: 0, undersides: 1.5, relief: .7, runs: uneven && runs(6, 6) })
})
