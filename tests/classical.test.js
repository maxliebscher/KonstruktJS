import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { FacadeMesh, Frame } from '../src/facade/index.js'
import { Clay, addSurface, atticBase, capital, carvedColumn, modillions, moulding, rampBalustrade, shaft, sweep, vaseBalustrade, vaseProfile } from '../src/classical/index.js'

const f = new Frame([0, 0], [4, 0])
const box = mesh => { const b = new Box3(), v = new Vector3(), add = (z, m) => { for (let i = 0; i < z.position.length; i += 3) { v.fromArray(z.position, i); b.expandByPoint(m ? v.applyMatrix4(m) : v) } }; for (const z of mesh.zones.values()) add(z); for (const p of mesh.shared.values()) for (const m of p.matrices) for (const z of p.mesh.zones.values()) add(z, m); return b }
const sound = mesh => { for (const m of [mesh, ...[...mesh.shared.values()].map(p => p.mesh)]) for (const z of m.zones.values()) for (const k in z) assert.ok(z[k].every(Number.isFinite), k) }

test('mouldings pass through their points', () => {
  for (const kind of ['recta', 'reversa', 'ovolo', 'cove', 'torus']) { const p = moulding([0, 0], [.1, 0], [kind, .3, .2, .02], [0, .25]); assert.deepEqual(p.at(-1), [0, .25]); assert.ok(p.some(([x, y]) => Math.abs(x - .3) < 1e-9 && Math.abs(y - .2) < 1e-9), kind); assert.ok(p.length > 7) }
  assert.throws(() => moulding([0, 0], ['wave', 1, 1]), RangeError); assert.throws(() => moulding([0, 0], [1, NaN]), RangeError)
})
test('turned sections rise and end at their height', () => {
  for (const [rows, h] of [[atticBase(.2, .15), .15], [shaft(.2, 3), 3], [vaseProfile(.6, .2), .6 * .91]]) { assert.ok(Math.abs(rows.at(-1)[1] - h) < 1e-9); rows.forEach(([r, y], i) => assert.ok(r > 0 && (!i || y >= rows[i - 1][1] - 1e-9))) }
  assert.throws(() => shaft(.2, .1), RangeError); assert.throws(() => atticBase(0), RangeError)
})
test('capitals are symmetric, sound and shared', () => {
  for (const order of ['corinthian', 'ionic']) {
    const c = capital(order, { detail: 'low' }), n = c.position.length; assert.equal(c, capital(order, { detail: 'low' }))
    assert.ok(n > 2000 && c.normal.length === n && c.shade.length === n && c.index.every(i => i >= 0 && i < n)); assert.ok(c.shade.every(s => s > 0 && s <= 1) && Math.min(...c.shade) < .6)
    const lim = a => c.position.reduce(([l, h], p) => [Math.min(l, p[a]), Math.max(h, p[a])], [9, -9]); for (const a of [0, 2]) { const [l, h] = lim(a); assert.ok(Math.abs(l + h) < 1e-9 && h < .2 * 2) }
    // triangles turn the way their normals point
    let wrong = 0, all = 0; for (let i = 0; i < c.index.length; i += 3) { const [p, q, r] = [0, 1, 2].map(k => new Vector3(...c.position[c.index[i + k]])), g = q.sub(p).cross(r.sub(p)); all += g.length(); if (g.dot(new Vector3(...c.normal[c.index[i]])) < 0) wrong += g.length() } assert.ok(wrong < all * .025, order + wrong / all)
    const m = addSurface(new FacadeMesh(), c); assert.equal(m.triangles, c.index.length / 3); assert.equal(m.zones.get('stone').color.length, m.zones.get('stone').position.length); sound(m)
  }
  assert.throws(() => capital('doric'), RangeError); assert.throws(() => capital('ionic', { detail: 'best' }), RangeError)
})
test('columns stand on their point, reach their height and are instanced', () => {
  const m = new FacadeMesh(); for (const x of [0, 2]) carvedColumn(m, { x, y: 1, z: 0 }, { height: 4, detail: 'low' })
  assert.equal(m.shared.size, 1); const b = box(m); assert.ok(Math.abs(b.min.y - 1) < 1e-6 && Math.abs(b.max.y - 5) < .02); sound(m)
  assert.throws(() => carvedColumn(m, { x: 0, y: 0, z: 0 }, { height: 1, radius: .3 }), RangeError)
})
test('a balustrade climbs with its stair', () => {
  for (const rise of [0, 1, -1]) { const m = new FacadeMesh(); vaseBalustrade(m, f, 0, 3, 0, { rise, detail: 'low' }); sound(m); const b = box(m); assert.ok(Math.abs(b.min.y - Math.min(0, rise)) < 1e-6 && Math.abs(b.max.y - .95 - Math.max(0, rise)) < 1e-6); assert.equal([...m.shared.values()][0].matrices.length, 12) }
  assert.throws(() => vaseBalustrade(new FacadeMesh(), f, 0, .1, 0), RangeError); assert.throws(() => vaseBalustrade(new FacadeMesh(), f, 0, 1, 0, { rise: 9 }), RangeError)
})
test('modillions hang below their line in front of the wall', () => {
  const m = new FacadeMesh(); modillions(m, f, 0, 4, 3); const b = box(m); assert.ok(b.max.y < 3 + 1e-6 && b.min.y > 2.85 && b.min.z > -1e-6 && Math.abs(b.max.z - .26) < 1e-6); sound(m); assert.throws(() => modillions(m, f, 0, 4, 3, { reach: .05 }), RangeError)
})
test('clay makes closed bodies of the right size', () => {
  const c = new Clay().ball([0, 0, 0], .3).mesh([-.4, -.4, -.4], [.4, .4, .4], .03), edges = new Map(); let volume = 0
  for (let i = 0; i < c.index.length; i += 3) { const t = c.index.slice(i, i + 3), [p, q, r] = t.map(k => new Vector3(...c.position[k])); volume += p.dot(q.cross(r)) / 6; for (let k = 0; k < 3; k++) { const key = [t[k], t[(k + 1) % 3]].sort((a, b) => a - b).join(); edges.set(key, (edges.get(key) ?? 0) + 1) } }
  assert.ok([...edges.values()].every(n => n === 2)); assert.ok(Math.abs(volume / (4 / 3 * Math.PI * .027) - 1) < .02)
})
test('a balustrade follows a winding line', () => {
  const line = Array.from({ length: 25 }, (_, i) => { const a = Math.PI * i / 24; return new Vector3(2 * Math.cos(a), i / 12, 2 * Math.sin(a)) }), m = new FacadeMesh(); rampBalustrade(m, line, { height: .9, cap: 'wood', detail: 'low' }); sound(m)
  const b = box(m); assert.ok(Math.abs(b.min.y) < 1e-6 && Math.abs(b.max.y - 2.9) < 1e-6 && b.max.x < 2.2); assert.ok(m.zones.has('wood'))
  const posts = [...m.shared.values()][0].matrices.map(k => new Vector3().setFromMatrixPosition(k)); assert.ok(posts.length > 20); for (const p of posts) assert.ok(Math.abs(Math.hypot(p.x, p.z) - 2) < .02)
  assert.throws(() => rampBalustrade(m, line.slice(0, 1)), RangeError); assert.throws(() => rampBalustrade(m, line, { height: .3 }), RangeError)
})
test('a swept section faces outwards whichever way it travels', () => {
  const square = [[.1, 0], [.1, .2], [-.1, .2], [-.1, 0]]
  for (const line of [[[0, 0, 0], [2, 1, 0]], [[0, 0, 0], [0, 0, 2]], [[2, 0, 1], [0, .5, 0], [-2, .5, 1]]]) for (const l of [line, [...line].reverse()]) {
    const m = new FacadeMesh(); sweep(m, l.map(p => new Vector3(...p)), square); let sum = 0
    for (const { position: p } of m.zones.values()) for (let i = 0; i < p.length; i += 9) sum += new Vector3(...p.slice(i, i + 3)).dot(new Vector3(...p.slice(i + 3, i + 6)).cross(new Vector3(...p.slice(i + 6, i + 9)))) / 6
    assert.ok(sum > .05, String(sum))
  }
})
