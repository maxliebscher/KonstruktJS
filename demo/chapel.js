import * as THREE from 'three'
import { FacadeMesh, Frame, openingOutline } from 'konstruktjs/facade'
import * as G from 'konstruktjs/gothic'

/** A made-up chapel front, cut open at the side, that shows the parts of konstruktjs/gothic. */
export function chapelBay() {
  const m = new FacadeMesh(), plan = G.rect(-5, -9, 5, 0), [south, east, , west] = G.sides(plan), top = 9
  const door = { s: 5, y: 0, w: 3.4, h: 5, head: 'pointed', rise: 2.6 }, gable = [[0, 0], [10, 0], [10, top], [5, top + 5], [0, top]], rose = { s: 5, y: 8.4, w: 1.5, h: 2.7, head: 'pointed' }
  G.wall(m, south, 0, top, [door, rose], { outline: gable })
  const inner = G.portal(m, south, door, { orders: 3 }); m.face(south, openingOutline(inner), 'wood', { d: inner.d + .02 })
  G.ogeeHood(m, south, door, { lift: 1.5, finial: 1.2, returns: .3 }); G.window(m, south, rose, { lights: 2 })
  G.rake(m, south, [0, top], [5, top + 5]); G.rake(m, south, [5, top + 5], [10, top])
  for (const s of [1.3, 8.7]) G.blindPanels(m, south, s - .75, s + .75, 1.4, 7.6, { count: 2 })
  const lights = [2.3, 6.7].map(s => ({ s, y: 2.2, w: 2.3, h: 5.2, head: 'pointed' }))
  G.wall(m, east, 0, top, lights); for (const o of lights) G.window(m, east, o, { lights: 3, transoms: [.42], foils: 'packed' })
  G.battlement(m, east, 0, 9, top)
  for (const f of [east, west]) for (const s of [.4, 4.5, 8.6]) if (f === east || s < 1 || s > 8) G.buttress(m, f, s, .7, 0, [[3, 1.1], [6.4, .7], [8.2, .4]], { gablet: f === east })
  G.plinth(m, plan, 0)
  for (const x of [-5, 5]) G.pinnacle(m, [x, 8.2, 0], { size: .8, shaft: 2.6, spire: 3.4 })
  // room behind the open west side: two fans of a vault and a truss
  const y = 4.6, crown = 8.4, V = (x, h, z) => new THREE.Vector3(x, h, z)
  for (const z of [-.4, -4.5]) for (const k of [0, 1]) { const f = z - k * 4.1, d = k ? 1 : -1; G.fan(m, V(4.6, y, f), Array.from({ length: 9 }, (_, i) => { const t = i / 8; return t < .5 ? V(4.6 - 4.6 * t * 2, crown, f + d * 2.05) : V(0, crown, f + d * 2.05 * (2 - 2 * t)) }), { rings: [.6, .85] }) }
  for (const z of [-.4, -4.5, -8.6]) { m.lathe([4.6, .9, z], [[.13, 0], [.12, 3.4]], 'stone', { sides: 24 }); G.leafCapital(m, [4.6, 4.25, z], { radius: .12, height: .85, spread: 2.8 }) }
  for (const z of [-2.45, -6.55]) G.boss(m, [0, crown, z], .3)
  G.timberTruss(m, new Frame([-5, -8.6], [5, -8.6]), 5, { half: 4.8, foot: 6.5, plate: top, ridge: top + 4.6 })
  // oriel and climbing balustrade beside the chapel
  const w = new Frame([8, -1], [13, -1]); G.wall(m, w, 0, 7.6, []); G.battlement(m, w, 0, 5, 7.6, { pierced: true })
  G.oriel(m, [[9.1, -1], [9.7, -.1], [11.3, -.1], [11.9, -1]], 3.2, 6, { windows: (i, f) => [{ o: { s: f.length / 2, y: 3.6, w: f.length - .3, h: 2.1, head: 'pointed', rise: .6 }, lights: i === 1 ? 2 : 1 }] })
  G.pierced(m, new Frame([8, 1.4], [13, 1.4]), [0, 0], [5, 2], { count: 10 })
  return m
}
/** Finishes for the zones that the facade module does not bring along. */
export function chapelFinishes() {
  const f = (color, roughness, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra })
  return { lead: f(0x777a7c, .6), glass: f(0x18222a, .15), dark: f(0x101010, 1), vault: f(0xcfc5ae, .9, { side: THREE.DoubleSide }), timber: f(0x5a4029, .8) }
}
/** A made-up church front with a rose, and one bay of its flank with a flying buttress. */
export function churchBay() {
  const m = new FacadeMesh(), plan = G.rect(-4.4, -7, 4.4, 0), [south, east] = G.sides(plan), c = south.length / 2, top = 13
  const rose = { s: c, y: 4.6, w: 6.8, h: 7.4, head: 'pointed', rise: 4.6 }, eye = { s: c, y: 15.4, r: 1.1 }, door = { s: c, y: .45, w: 2.6, h: 3.4, head: 'pointed' }, tip = top + 6
  m.face(south, [[0, 0], [south.length, 0], [south.length, top], [c, tip], [0, top]], 'stone', { holes: [openingOutline(rose), openingOutline(door), openingOutline({ s: c, y: eye.y - eye.r, w: 2 * eye.r, h: 2 * eye.r, head: 'round' })], reveal: .4 })
  G.roseWindow(m, south, rose); m.slab(south, openingOutline({ s: c, y: eye.y - eye.r, w: 2 * eye.r, h: 2 * eye.r, head: 'round' }), -.4, -.36, 'stone', { back: true }); G.roseWindow(m, south, eye, { petals: 6, hub: .24, bar: .09, d: -.12, depth: .2 })
  m.face(south, openingOutline(door), 'wood', { d: -.36 }); G.ogeeHood(m, south, door, { grow: .2, lift: .5, width: .18, depth: .2, crocket: .2, finial: .1 }); G.perron(m, south, c - 1.7, c + 1.7, .45)
  const light = { s: 3.5, y: 6.4, w: 3, h: 5.2, head: 'pointed' }; G.wall(m, east, 0, top, [light]); G.window(m, east, light, { lights: 3 })
  for (const s of [.5, 6.5]) { const p = east.at(s, 0), g = new Frame([p.x + 6, p.z], [p.x, p.z]); m.box(g, -1.5, 0, 0, 8.4, -.45, .45, 'stone'); G.flyer(m, g, [0, 8], [6, 11.8], { open: s < 1 }); G.pinnacle(m, [p.x + 6.75, 8.4, p.z], { size: .7, shaft: 1.2, spire: 2.6 }) }
  G.plinth(m, plan, 0)
  return m
}
