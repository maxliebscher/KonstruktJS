import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { FacadeMesh, Frame, grow, openingOutline } from 'konstruktjs/facade'
import * as G from 'konstruktjs/gothic'
import { chapelBay, chapelFinishes, churchBay } from '../demo/chapel.js'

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
const volume = (m, zone) => { const p = m.zones.get(zone).position; let v = 0; for (let i = 0; i < p.length; i += 9) v += new Vector3(p[i], p[i + 1], p[i + 2]).dot(new Vector3(p[i + 3], p[i + 4], p[i + 5]).cross(new Vector3(p[i + 6], p[i + 7], p[i + 8]))) / 6; return v }
test('a worked arris takes stone away and leaves the size and the opening as they are', () => {
  const outline = [[0, 0], [4, 0], [4, 3], [0, 3]], holes = [openingOutline({ s: 2, y: .5, w: 1, h: 2, head: 'pointed' })], make = o => { const m = new FacadeMesh(); m.slab(front(), outline, 0, .3, 's', { back: true, holes, ...o }); sound(m); return m }
  const plain = make({}), rounded = make({ edge: .05, holeEdge: [[.08, 0], [.03, .03], [0, .1]] }), both = make({ edge: .05, backEdge: .05 })
  assert.ok(volume(plain, 's') > volume(rounded, 's') && volume(rounded, 's') > volume(plain, 's') * .94); assert.ok(volume(both, 's') < volume(plain, 's'))
  for (const m of [rounded, both]) for (const axis of [0, 1, 2]) extent(m, axis).forEach((e, i) => close(e, extent(plain, axis)[i]))
})
test('an outline grows on every side', () => {
  const xs = p => p.map(q => q[0]); for (const o of [[[0, 0], [2, 0], [2, 1], [0, 1]], [[0, 1], [2, 1], [2, 0], [0, 0]]]) { const g = grow(o, .1); close(Math.min(...xs(g)), -.1); close(Math.max(...xs(g)), 2.1) }
})
test('leaves are solid, as high as asked and sit on the edge they grow from', () => {
  const m = new FacadeMesh(); G.crocketShape(m, .5, 's'); sound(m); assert.ok(volume(m, 's') > 0); const [a, b] = extent(m, 1); assert.ok(a < 0 && a > -.15 && b > .42 && b < .56, `${a} ${b}`)
  const f = new FacadeMesh(); G.leafFinial(f, [0, 2, 0], 1, 's'); sound(f); assert.ok(volume(f, 's') > 0); const [c, d] = extent(f, 1); close(c, 2, .02); close(d, 3, .02)
})
/** The one mesh behind the copies of a part. */
const only = m => { assert.equal(m.shared.size, 1); return [...m.shared.values()][0].mesh }
test('a leaf capital ends at its height and is widest near the abacus, a boss hangs below its point', () => {
  for (const sides of [0, 4, 8]) { const m = new FacadeMesh(); for (const y of [0, 2]) G.leafCapital(m, [0, y, 0], { radius: .1, height: .5, sides, turn: y, zone: 's' }); sound(m); const one = only(m); assert.ok(volume(one, 's') > 0); const [a, b] = extent(one, 1), [c, d] = extent(one, 0); close(b, .5); assert.ok(a > -.05 && c < -.2 && d > .2 && d < .42, `${a} ${c} ${d}`) }
  const m = new FacadeMesh(); G.boss(m, [0, 3, 0], .3, 's'); sound(m); const one = only(m); assert.ok(volume(one, 's') > 0); const [a, b] = extent(one, 1); assert.ok(a > -.3 && a < -.2 && b < .15, `${a} ${b}`)
})
test('carving can have a finish of its own', () => {
  const m = new FacadeMesh(); G.pinnacle(m, [0, 0, 0], { zone: 'stone', carving: 'leaf' }); G.portal(m, front(), { s: 4, y: 0, w: 3, h: 5, head: 'pointed' }, { carving: 'leaf' }); sound(m); assert.ok(bodies(m).some(b => b.zones.has('leaf')) && bodies(m).some(b => b.zones.has('stone')))
})
test('string courses and labels start and end at the wall', () => {
  const s = G.stringProfile(.2); close(s[0][0], 0); close(s.at(-1)[0], 0); close(Math.max(...s.map(p => p[0])), .2, .01); const l = G.labelProfile(-.05, .05, 0, .1); close(l[0][1], 0); close(l.at(-1)[1], 0); close(Math.max(...l.map(p => p[1])), .1, .005); for (const p of l) assert.ok(p[0] >= -.05 - 1e-9 && p[0] <= .05 + 1e-9)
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
  assert.ok(m.triangles < 1500000, m.triangles)
})
test('the lights of a rose stay inside it, apart from each other and turn into themselves', () => {
  const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + (a[0] * b[1] - b[0] * a[1]) / 2 }, 0)
  for (const petals of [6, 8, 12]) for (const o of [{ s: 4, y: 5, r: 2 }, { s: 4, y: 1, w: 6, h: 7, head: 'pointed' }, { s: 4, y: 1, w: 5, h: 5 }]) {
    const m = new FacadeMesh(), { circle, lights } = G.roseWindow(m, front(), o, { petals }); sound(m); assert.ok(lights.length >= 1 + 3 * petals)
    if (o.r) close(circle.r, 2); else assert.ok(circle.r > 2 && circle.r <= o.w / 2 + 1e-9)
    let glass = 0; for (const l of lights) { assert.ok(area(l) > 0); glass += area(l) } const share = glass / (Math.PI * circle.r ** 2); assert.ok(share > .45 && share < .95, share)
    // the plate keeps the stone between the lights: its front is the outline without them
    const plate = new FacadeMesh(); G.roseWindow(plate, front(), o, { petals, ring: false }); assert.ok(plate.triangles > 200)
    for (const [i, l] of lights.entries()) for (const p of l) for (const [j, k] of lights.entries()) if (i !== j) { let odd = false; k.forEach((a, n) => { const b = k[(n + 1) % k.length]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) odd = !odd }); assert.ok(!odd, `${petals} ${i} ${j}`) }
  }
  assert.throws(() => G.roseWindow(new FacadeMesh(), front(), { s: 4, y: 5, r: 2 }, { petals: 3 }), RangeError)
})
test('a flying buttress reaches from the pier to the wall in either direction', () => {
  for (const open of [false, true]) for (const [a, b] of [[[1, 6], [7, 9]], [[7, 6], [1, 9]]]) { const m = new FacadeMesh(); G.flyer(m, front(), a, b, { open }); sound(m); assert.ok(volume(m, 'stone') > 0); for (const s of [2, 4, 6]) { const v = []; for (const z of [m.zones.get('stone').position]) for (let i = 0; i < z.length; i += 3) if (Math.abs(z[i] - s) < .5) v.push(z[i + 1]); assert.ok(v.length) } if (!open) { const t = facing(m, 'stone'); assert.ok(t > 6 * .7 && t < 6 * 2.2, t) } const [x0, x1] = extent(m, 0), [y0] = extent(m, 1); assert.ok(x0 > .8 && x1 < 7.2); close(y0, 6 - 2.2, .01) }
  assert.throws(() => G.flyer(new FacadeMesh(), front(), [0, 6], [5, 4]), RangeError)
})
test('steps before a door go down and grow outwards', () => { const m = new FacadeMesh(); G.perron(m, front(), 3, 5, .45); sound(m); const [a, b] = extent(m, 1), [c, d] = extent(m, 2); close(a, 0); close(b, .45); close(c, -.02); close(d, 3 * .34) })
test('the church example has a finish for every zone', () => { const m = churchBay(); sound(m); const known = new Set([...Object.keys(chapelFinishes()), 'stone', 'wood', 'plinth']); for (const b of bodies(m)) for (const z of b.zones.keys()) assert.ok(known.has(z), z) })
