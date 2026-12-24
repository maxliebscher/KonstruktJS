import * as F from 'konstruktjs/facade'
import * as G from 'konstruktjs/gothic'

const river = { field: ['barry', 'argent', 'azure', 8], charges: [['bend', 'gules'], ['fish', 'or', [[-.26, .24, .34], [0, 0, .34], [.26, -.24, .34]]]] }, hill = { field: 'vert', charges: [['chevron', 'or'], ['castle', 'argent', [[-.28, .3, .3], [.28, .3, .3], [0, -.3, .3]]]] }
const abbess = { robe: 0x7c1f36, mantle: 'azure', collar: 'ermine', head: 'veil', halo: 'or', left: 'crozier', right: 'book' }, bishop = { robe: 'argent', mantle: 'gules', head: 'mitre', stole: 'or', left: 'crozier', right: 'bless', beard: .07, hair: 0xcfc8b8 }
const aged = (paint, seed) => p => { paint(p); G.mellow(p, seed) }
/** Made-up pictures for one window with two figures, two shields and a round light, and for one with patterned quarries. */
export const demoSheet = G.glassSheet({
  abbess: { w: .8, h: 1.7, paint: aged(p => G.figurePanel(p, abbess), 1) }, bishop: { w: .8, h: 1.7, paint: aged(p => G.figurePanel(p, bishop), 2) },
  river: { w: .8, h: 1.45, paint: aged(p => G.armsPanel(p, river), 3) }, hill: { w: .8, h: 1.45, paint: aged(p => G.armsPanel(p, { grid: [1, 1], of: [hill], impaling: 'ermine' }, { crest: 'eagle' }), 4) },
  eye: { w: .8, h: .8, paint: aged(p => G.eyePanel(p, { quarterly: [river, hill, hill, river] }), 5) }, quarries: { w: .8, h: 3, paint: aged(p => G.quarryPanel(p, { pitch: .2, tones: [0x5c2f80, 0xa82232, 0xe0aa30], signs: ['or'], strewn: ['rose', 'gules'] }), 6) }
}, { scale: 320 })
export function glassBay() {
  const m = new F.FacadeMesh(), f = new F.Frame([-3.5, 0], [3.5, 0]), a = { s: 2, y: 1, w: 2, h: 4.6, head: 'pointed' }, b = { ...a, s: 5 }, o = { lights: 2, d: -.25, depth: .16, glass: 'dark' }
  G.wall(m, f, 0, 6.6, [a, b], { reveal: .3 })
  const left = G.window(m, f, a, { ...o, transoms: [.4] }), right = G.window(m, f, b, o), at = { d: -.32, zone: 'picture' }
  G.glaze(m, f, left, demoSheet, ({ eye, row, col }) => eye !== undefined ? 'eye' : [['river', 'hill'], ['abbess', 'bishop']][row][col], at); G.glaze(m, f, right, demoSheet, ({ eye }) => eye === undefined ? 'quarries' : 'eye', at)
  return m
}
