import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { findValleys, valleyFaces, valleyGutters } from '../src/roof/index.js'

// Slopes of 45 degrees, two triangles each
const quad = (a, b, c, d) => [...a, ...b, ...c, ...a, ...c, ...d]
const south = quad([-10, 0, 10], [10, 0, 10], [10, 10, 0], [-10, 10, 0]), north = quad([10, 0, -10], [-10, 0, -10], [-10, 10, 0], [10, 10, 0]), wing = quad([3, 2, 12], [3, 2, 0], [0, 5, 0], [0, 5, 12])
test('A valley runs where two slopes cross, a ridge is not one', () => {
  assert.equal(findValleys([...south, ...north]).length, 0)
  const found = findValleys([...south, ...wing]); assert.equal(found.length, 1)
  const { a, b } = found[0]; for (const p of [a, b]) { assert.ok(Math.abs(p.y - (10 - p.z)) < 1e-6); assert.ok(Math.abs(p.y - (5 - p.x)) < 1e-6) }
  assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 3 * Math.SQRT2) < 1e-6)
})
test('A level crease between a steep and a flat slope needs no gutter', () => {
  assert.equal(findValleys([...south, ...quad([-10, -1, 13], [10, -1, 13], [10, 0, 10], [-10, 0, 10])]).length, 0)
})
test('Geometries work like lists, with or without an index', () => {
  const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute([...south, ...wing], 3)), n = g.getAttribute('position').count
  assert.equal(findValleys(g).length, 1); g.setIndex(Array.from({ length: n }, (_, i) => i)); assert.equal(findValleys(g).length, 1)
  assert.throws(() => findValleys([1, 2, 3]), TypeError)
})
test('Gutters lie above both slopes and measure their width', () => {
  const valleys = findValleys([...south, ...wing]), faces = valleyFaces(valleys, { width: .3, lift: .05 }); assert.equal(faces.length, 8); assert.equal(valleyFaces(valleys, { welt: 0 }).length, 2)
  const g = valleyGutters(valleys, { width: .3, lift: .05 }), p = g.getAttribute('position'), n = g.getAttribute('normal'); assert.equal(p.count, 48)
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); assert.ok(y > Math.max(10 - p.getZ(i), 5 - p.getX(i)) - .03); assert.ok(Number.isFinite(n.getX(i))) }
  const u = g.getAttribute('uv'); assert.ok(Math.abs(Math.max(...Array.from({ length: u.count }, (_, i) => u.getY(i))) - .32) < 1e-6)
})
