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
