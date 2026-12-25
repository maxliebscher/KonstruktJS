import * as F from 'konstruktjs/facade'

/** Three pieces of wall side by side: chiselled stone with a window frame and a column, chiselled blocks, and coursed ashlar from the shader. */
export function tooledBay() {
  const m = new F.FacadeMesh(), f = new F.Frame([-4.5, 0], [4.5, 0]), window = { s: 1.5, y: 1.3, w: 1.1, h: 1.7, head: 'round' }
  m.face(f, [[0, 0], [2.9, 0], [2.9, 3.8], [0, 3.8]], 'stone', { holes: [F.openingOutline(window)], reveal: .22 })
  F.surround(m, f, window, { sill: true }); F.windowLights(m, f, window, { cols: 2, rows: [.7] }); F.column(m, f.at(.35, 0, .3), { height: 3.4, radius: .17 }); F.column(m, f.at(2.6, 0, .3), { height: 3.4, radius: .17 })
  m.box(f, 2.9, 6, 0, 3.8, -.4, 0, 'tooled'); m.box(f, 3.3, 4.1, 0, 3.8, 0, .3, 'tooled')
  m.box(f, 6, 9, 0, 3.8, -.4, 0, 'coursed')
  F.ledge(m, f, 0, 9, 3.8, F.profiles.cornice(.3, .35)); for (const [a, b] of [[0, 3.24], [4.16, 9]]) m.box(f, a, b, 0, .3, 0, .06, 'plinth')
  return m
}
export const tooledFinishes = () => ({ stone: F.createTooledStone(), tooled: F.createTooledStone({ course: .4, seed: 8, name: 'tooled' }), coursed: F.createAshlar({ course: .4 }) })
