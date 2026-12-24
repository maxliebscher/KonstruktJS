import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshStandardMaterial, PerspectiveCamera, Vector3 } from 'three'
import { createPaving, pavingKinds } from 'konstruktjs/paving'

const material = new MeshStandardMaterial(), street = { line: [[0, 0], [10, 0]], band: [-2, 2], material }
const spots = p => p.stones.map(s => new Vector3().setFromMatrixPosition(s.matrix))
const sizes = s => { const e = s.matrix.elements; return [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[8], e[9], e[10])] }

test('Stones fill the band without overlap', () => {
  for (const kind of Object.keys(pavingKinds)) {
    const p = createPaving({ ...street, kind }), area = p.stones.reduce((a, s) => a + sizes(s)[0] * sizes(s)[1], 0)
    assert.ok(area > 40 * 0.74 && area < 40, `${kind} covers ${area}`)
    for (const v of spots(p)) assert.ok(v.x > 0 && v.x < 10 && Math.abs(v.z) < 2)
  }
})
test('Rows run across the line or along it', () => {
  const x = s => Math.abs(s.matrix.elements[0]) / sizes(s)[0]
  assert.ok(createPaving(street).stones.every(s => x(s) < 0.1)); assert.ok(createPaving({ ...street, kind: 'kerb', band: [0, 0.3] }).stones.every(s => x(s) > 0.99))
})
test('Stones follow ground, mask and look', () => {
  const p = createPaving({ ...street, height: x => x * 0.1, mask: x => x < 5, look: x => ({ damp: x < 2 ? 1 : 0, sink: 0.02 }), rough: 0, lift: 0 })
  for (const s of p.stones) { const v = new Vector3().setFromMatrixPosition(s.matrix); assert.ok(v.x < 5 && Math.abs(v.y - v.x * 0.1 + 0.02) < 1e-6); assert.equal(s.damp, v.x < 2 ? 1 : 0); assert.ok(s.matrix.determinant() > 0) }
  const up = new Vector3().setFromMatrixColumn(p.stones[0].matrix, 1); assert.ok(up.y > 0.98 && up.x < 0)
})
test('Bends keep their stones together', () => {
  const p = createPaving({ ...street, line: [[0, 0], [6, 0], [10, 6]], kind: 'kerb', band: [0, 0.3] }), v = spots(p)
  for (let i = 1; i < v.length; i++) assert.ok(v[i].distanceTo(v[i - 1]) < 1.3)
})
test('Detail follows the camera and shapes face outwards', () => {
  const p = createPaving({ ...street, line: [[0, 0], [80, 0]] }), camera = new PerspectiveCamera(); camera.position.set(0, 1.6, 0); camera.updateMatrixWorld(); p.update(camera)
  const seen = p.group.children.filter(c => c.visible).map(c => c.children[0].name); assert.ok(seen.includes('paving-near') && seen.includes('paving-far')); assert.equal(seen.length, p.group.children.length / 2)
  for (const c of p.group.children.slice(0, 2)) { const g = c.children[0].geometry, i = g.index, q = g.attributes.position, a = new Vector3(), b = new Vector3(), d = new Vector3(), m = new Vector3(0, -0.05, 0)
    for (let k = 0; k < i.count; k += 3) { a.fromBufferAttribute(q, i.getX(k)); b.fromBufferAttribute(q, i.getX(k + 1)); d.fromBufferAttribute(q, i.getX(k + 2)); const n = b.clone().sub(a).cross(d.clone().sub(a)); assert.ok(n.dot(a.clone().add(b).add(d).divideScalar(3).sub(m)) > -1e-9, c.children[0].name + ' triangle ' + k / 3) } }
})
test('A seed repeats the paving', () => {
  const key = seed => createPaving({ ...street, seed }).stones.map(s => s.matrix.elements.join()).join()
  assert.equal(key(3), key(3)); assert.notEqual(key(3), key(4))
})
test('Bad input is refused', () => {
  assert.throws(() => createPaving({ ...street, kind: 'marble' }), /Unknown paving kind/); assert.throws(() => createPaving({ ...street, line: [[0, 0]] }), RangeError)
  assert.throws(() => createPaving({ ...street, band: [1, 1] }), RangeError); assert.throws(() => createPaving({ ...street, height: () => NaN }), /finite/)
})
