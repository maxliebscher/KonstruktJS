import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { FacadeMesh, Frame } from 'konstruktjs/facade'
import * as G from 'konstruktjs/gothic'
import { chapelBay, chapelFinishes } from '../demo/chapel.js'

const front = () => new Frame([0, 0], [8, 0]), close = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} instead of ${b}`)
const bodies = m => [m, ...[...m.shared.values()].map(s => s.mesh)]
function sound(m) {
  assert.ok(m.triangles > 0)
  for (const { position, normal, uv } of bodies(m).flatMap(b => [...b.zones.values()])) {
    assert.ok([...position, ...normal, ...uv].every(Number.isFinite)); for (let i = 0; i < normal.length; i += 3) close(Math.hypot(normal[i], normal[i + 1], normal[i + 2]), 1, 1e-3)
  }
}
const extent = (m, axis) => { let a = Infinity, b = -Infinity; for (const z of m.zones.values()) for (let i = axis; i < z.position.length; i += 3) { a = Math.min(a, z.position[i]); b = Math.max(b, z.position[i]) } return [a, b] }
/** Area of a zone that faces south. */
const facing = (m, zone) => { const p = m.zones.get(zone).position; let s = 0; for (let i = 0; i < p.length; i += 9) { const n = new Vector3(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]).cross(new Vector3(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2])); if (n.z > 0) s += n.z / 2 } return s }

test('every side of a plan looks outwards, inward frames look into the room', () => {
  for (const plan of [G.rect(-3, -2, 5, 4), G.ngon(1, 2, 3), G.ngon(0, 0, 2, 6, .3)]) {
    const c = plan.reduce((s, p) => [s[0] + p[0] / plan.length, s[1] + p[1] / plan.length], [0, 0])
    for (const [frames, sign] of [[G.sides(plan), 1], [G.inward(plan), -1]]) for (const f of frames) { const a = f.at(f.length / 2, 0), b = f.at(f.length / 2, 0, .1); assert.equal(Math.sign(Math.hypot(b.x - c[0], b.z - c[1]) - Math.hypot(a.x - c[0], a.z - c[1])), sign) }
    G.sides(G.offset(plan, .5)).forEach((f, i) => { const g = G.sides(plan)[i], p = f.at(f.length / 2, 0); close((p.x - g.x) * -g.uz + (p.z - g.z) * g.ux, .5) })
  }
})
test('tracery stays inside its opening and leaves room for glass', () => {
  for (const foils of [true, false, 'packed']) for (const lights of [1, 2, 3, 4]) for (const head of ['pointed', 'flat']) {
    const m = new FacadeMesh(), o = { s: 4, y: 1, w: 2.4, h: 5, head }; G.traceryWindow(m, front(), o, { lights, foils, transoms: [.4], bead: false }); sound(m)
    const [a, b] = extent(m, 0), [c, d] = extent(m, 1); close(a, 2.8, 1e-3); close(b, 5.2, 1e-3); close(c, 1, 1e-3); close(d, 6, 1e-3)
    const share = facing(m, 'stone') / facing(m, 'glass'); assert.ok(share > .1 && share < .7, `${lights} ${head} ${foils}: ${share}`)
  }
})
test('battlements end flush and share their merlons', () => {
  const m = new FacadeMesh(); G.battlement(m, front(), 0, 8, 5, { string: false }); sound(m); const [a, b] = extent(m, 0); close(a, 0); close(b, 8); assert.ok(m.shared.size === 2)
})
test('buttress steps back at every stage, a portal at every order', () => {
  const m = new FacadeMesh(); G.buttress(m, front(), 4, .8, 0, [[3, 1.2], [6, .6]]); sound(m); assert.ok(extent(m, 2)[1] < 1.35 && extent(m, 2)[1] >= 1.2)
  const p = G.portal(m, front(), { s: 4, y: 0, w: 4, h: 6, head: 'pointed' }, { orders: 4, step: .3, depth: .25 }); close(p.w, 4 - 8 * .3); close(p.d, -1); sound(m)
})
test('a four-centred arch is symmetrical and rounder at the haunch than at the crown', () => {
  const p = G.tudorArch(2, 1.1); close(p[0][0], -2); close(p.at(-1)[0], 2); close(p[(p.length - 1) / 2][1], 1.1)
  p.forEach(([x, y], i) => { const q = p[p.length - 1 - i]; close(x, -q[0]); close(y, q[1]) }); for (let i = 1; i < p.length; i++) assert.ok(p[i][0] > p[i - 1][0])
})
test('the ribs of a fan start at the foot and arrive at their ends, the web faces the room', () => {
  const m = new FacadeMesh(), foot = new Vector3(0, 4, 0), ends = [[3, 0], [3, 1.5], [3, 3], [1.5, 3], [0, 3]].map(([x, z]) => new Vector3(x, 8, z))
  for (const list of [ends, [...ends].reverse()]) { const l = G.fan(m, foot, list, { start: 0, rings: [.5] }); l.forEach((c, i) => { assert.ok(c[0].distanceTo(foot) < 1e-6); assert.ok(c.at(-1).distanceTo(list[i]) < 1e-6) }) }
  sound(m); const n = m.zones.get('vault').normal; let down = 0; for (let i = 1; i < n.length; i += 3) down += n[i]; assert.ok(down < 0)
})
test('the example uses every large part and has a finish for every zone', () => {
  const m = chapelBay(); sound(m); const known = new Set([...Object.keys(chapelFinishes()), 'stone', 'wood', 'plinth']); for (const b of bodies(m)) for (const z of b.zones.keys()) assert.ok(known.has(z), z)
  assert.ok(m.triangles < 400000, m.triangles)
})
