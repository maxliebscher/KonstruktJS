import { DoubleSide, MeshStandardMaterial, Vector3 } from 'three'
import * as F from 'konstruktjs/facade'

/** One made-up vaulted room that shows every interior part of the facade module. */
export function roomBay() {
  const m = new F.FacadeMesh(), L = 12, W = 9, S = 4.6, R = 2.5, bays = [3, 9].map(s => ({ s, w: 3, rise: 1.7 }))
  const axis = new F.Frame([-L / 2, 0], [L / 2, 0]), shape = F.vault(m, axis, { from: 0, to: L, span: W, spring: S, rise: R, bays })
  F.coffered(m, shape, L / 2, 1.1); for (const s of [3, 9]) F.vaultOval(m, shape, s, 0, 1.5, 1.1)
  for (const f of [new F.Frame([-L / 2, -W / 2], [L / 2, -W / 2]), new F.Frame([L / 2, W / 2], [-L / 2, W / 2])]) {
    const windows = [3, 9].map(s => ({ s, y: 2, w: 1.7, h: 3.2, head: 'round' })), arch = s => F.arc(s, S, 1.5, 0, Math.PI, 20, 1.7).slice(1, -1)
    m.face(f, [[0, 0], [L, 0], [L, S], ...[9, 3].flatMap(s => [[s + 1.5, S], ...arch(s), [s - 1.5, S]]), [0, S]], 'stucco', { holes: windows.map(F.openingOutline), reveal: .25 })
    for (const o of windows) { F.windowLights(m, f, o, { d: -.25, cols: 2, rows: [.6], curtain: null }); F.surround(m, f, o, { width: .16, depth: .05, zone: 'stucco' }) }
    F.panelling(m, f, 0, L, 0, 1.5, { cols: 12 }); for (const s of [.35, 6, 11.65]) F.shadeLamp(m, f.at(s, 2.6, .5), { radius: .16, cord: .6 })
  }
  for (const [f, k] of [[new F.Frame([L / 2, -W / 2], [L / 2, W / 2]), 0], [new F.Frame([-L / 2, W / 2], [-L / 2, -W / 2]), 1]]) {
    const crown = Array.from({ length: 33 }, (_, i) => { const p = shape.point(k ? 0 : L, shape.reach * (1 - i / 16)); return [(k ? -1 : 1) * p.z + W / 2, p.y] })
    m.face(f, [[0, 0], [W, 0], ...(crown[0][0] > crown.at(-1)[0] ? crown : crown.reverse())], 'stucco'); F.panelling(m, f, 0, W, 0, 1.5, { cols: 9 })
    if (!k) { F.curtain(m, f, 2.4, 6.6, 1.5, { head: s => 3.9 + 1.5 * Math.sqrt(Math.max(0, 1 - ((s - 4.5) / 2.15) ** 2)), d: .1 }); for (const s of [2.5, 4.5]) F.swag(m, f, [s, 4], [s + 2, 4], { d: .25 }) }
  }
  m.polygon([[-6, .02, 4.5], [6, .02, 4.5], [6, .02, -4.5], [-6, .02, -4.5]].map(p => new Vector3(...p)), 'oak')
  for (const s of [3, 9]) F.chandelier(m, new Vector3(s - L / 2, 3.5, 0), { tiers: [{ r: .8, y: .45, arms: 10 }, { r: .5, y: .95, arms: 6 }], height: 1.7, rod: S + R - 3.5 - 1.7, thickness: .022 })
  return m
}
export function roomFinishes() {
  const make = (name, color, roughness = .8, more = {}) => new MeshStandardMaterial({ name, color, roughness, ...more })
  return { stucco: make('stucco', 0xe9e2d2), gilt: make('gilt', 0xb08a42, .45, { metalness: .5 }), fresco: make('fresco', 0x5d7482), oak: make('oak', 0x5a3c25, .55), drape: make('drape', 0x5a2622, .95, { side: DoubleSide }), bronze: make('bronze', 0x4a3a26, .45, { metalness: .5 }),
    candle: make('candle', 0xf2ead6), flame: make('flame', 0, .5, { emissive: 0xffc070, emissiveIntensity: 4 }), enamel: make('enamel', 0x2f4a3c, .4, { side: DoubleSide }) }
}

/** Curtains and bookshelves for a close look. */
export function libraryBay() {
  const m = new F.FacadeMesh(), f = new F.Frame([-3, 0], [3, 0]); m.face(f, [[0, 0], [6, 0], [6, 3.6], [0, 3.6]], 'stucco'); m.box(f, 0, 6, 0, .16, 0, .04, 'oak')
  const x0 = 1.9, x1 = 4.1; for (const s of [x0, 3, x1]) m.box(f, s - .03, s + .03, 0, 3, 0, .34, 'oak'); m.box(f, x0 - .08, x1 + .08, 3, 3.1, 0, .4, 'oak'); m.box(f, x0, x1, 0, 3, 0, .02, 'oak')
  for (let i = 0; i < 8; i++) { const y = .16 + i * .355; m.box(f, x0, x1, y - .03, y, .02, .33, 'oak'); for (const k of [0, 1]) F.bookRow(m, f, (k ? 3 : x0) + .03, (k ? x1 : 3) - .03, y, { d: .29, depth: .2, height: i < 2 ? [.26, .31] : [.18, .27], tidy: i % 3 ? .85 : .45, space: i % 3 ? 0 : .05, seed: i * 2 + k }) }
  for (const [a, b, side, seed] of [[.1, .85, 'left', 1], [.85, 1.6, 'right', 2]]) F.drapery(m, f, a, b, .02, 3.15, { d: .05, border: .1, borderZone: 'braid', edges: [side === 'left' ? 'right' : 'left', 'hem'], tie: { y: 1.15, width: .27, side }, seed, rows: 26, detail: 10 })
  F.drapery(m, f, 4.4, 5.9, .02, 3.15, { d: .05, border: .1, borderZone: 'braid', fringe: .14, fringeZone: 'fringe', ruffle: .09, ruffleZone: 'goldCloth', seed: 3 }); for (const [a, b] of [[.05, 1.65], [4.35, 5.95]]) m.box(f, a, b, 3.12, 3.18, .02, a < 3 ? .24 : .05, 'gilt')
  m.polygon([[-3, .001, 4], [3, .001, 4], [3, .001, 0], [-3, .001, 0]].map(p => new Vector3(...p)), 'oak'); return m
}
/** Woven band of lozenges: U across, V along, 10 cm a repeat. */
const braid = () => F.tileMaps(256, .1, .1, (u, v) => { const a = Math.abs(u - .5) * 2, r = a + Math.abs(v - .5) * 2, on = a > .86 || a > .7 && a < .76 || r < .62 && r > .4 || r < .16, w = Math.sin(u * 200) * Math.sin(v * 200) * .0002; return on ? [200, 160, 78, .0012 + w, .5] : [70, 20, 22, w, .9] })
/** Twisted threads that hang from a woven head; V counts metres from the ends. */
const fringe = () => F.tileMaps(256, .06, .2, (u, v) => { const n = 12, x = u * n % 1, head = v > .56, y = v * .2, t = head ? Math.abs(Math.sin(u * Math.PI * 16 + (v * 160 | 0) * Math.PI / 2)) : Math.sin(x * Math.PI), dark = head ? .75 + t * .3 : .35 + t * .75 * (.85 + .15 * Math.sin(y * 900 + x * 5)); return [214 * dark, 165 * dark, 66 * dark, t * (head ? .0006 : .002), .6] })
export const libraryFinishes = () => ({ ...roomFinishes(), drape: new MeshStandardMaterial({ name: 'drape', color: 0x7a1f24, roughness: .85, side: DoubleSide }), braid: new MeshStandardMaterial({ ...braid(), side: DoubleSide }), fringe: new MeshStandardMaterial({ ...fringe(), side: DoubleSide }), goldCloth: new MeshStandardMaterial({ color: 0xc99a3c, roughness: .6, side: DoubleSide }), binding: new MeshStandardMaterial(F.bindingMaps({ size: 2048 })), pages: new MeshStandardMaterial({ color: 0xd8ccb0, roughness: .95 }) })
