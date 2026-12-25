import assert from 'node:assert/strict'
import test from 'node:test'
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { breakGroup, breakSteps, debris, heap, noise3 } from '../src/ruin/index.js'

const material = new MeshBasicMaterial(), wall = () => { const g = new Group(), m = new Mesh(new PlaneGeometry(10, 8), material); m.name = 'stone'; m.position.y = 4; g.add(m); return g }
const bounds = g => { const b = [9, 9, 9, -9, -9, -9].map(v => v * 1e3); g.traverse(o => { if (!o.isMesh || o.isInstancedMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) [p.getX(i), p.getY(i), p.getZ(i)].forEach((v, k) => { assert.ok(Number.isFinite(v)); b[k] = Math.min(b[k], v); b[k + 3] = Math.max(b[k + 3], v) }) }); return b }

test('a wall is cut near the asked height, gets a back and leaves the source alone', () => {
  const g = wall(), before = g.children[0].geometry.attributes.position.array.join(), core = new MeshBasicMaterial(), out = breakGroup(g, (x, y) => 5 - y, { core, thick: .6 }), b = bounds(out)
  assert.ok(b[4] > 4 && b[4] < 7.2, 'top ' + b[4]); assert.ok(Math.abs(b[2] + .6) < 1e-6, 'back ' + b[2]); assert.ok(out.children.some(o => o.material === core)); assert.equal(g.children[0].geometry.attributes.position.array.join(), before)
})
test('without a core material the back is stone, not white', () => {
  const back = breakGroup(wall(), (x, y) => 5 - y).children.find(o => o.material !== material); assert.ok(back.material.isMeshStandardMaterial && back.material.color.r < .5)
})
test('without raggedness the cut is exact, and what is far from it stays whole', () => {
  const b = bounds(breakGroup(wall(), (x, y) => 5 - y, { ragged: 0 })); assert.ok(Math.abs(b[4] - 5) < 1e-6)
  assert.ok(Math.abs(bounds(breakGroup(wall(), () => 50))[4] - 8) < 1e-6); assert.equal(breakGroup(wall(), () => -50).children.length, 0)
})
test('other parts are cut without a core, small loose bits go, instances stay or fall whole', () => {
  const g = new Group(), rail = new Mesh(new BoxGeometry(10, .2, .2), material), row = new InstancedMesh(new BoxGeometry(.2, .2, .2), material, 10); rail.name = 'wood'; for (let i = 0; i < 10; i++) row.setMatrixAt(i, new Matrix4().makeTranslation(i, 0, 0)); g.add(rail, row)
  const out = breakGroup(g, x => 3.5 - x, { ragged: 0 }), kept = out.children.find(o => o.isInstancedMesh); assert.equal(kept.count, 4); assert.ok(Math.abs(bounds(out)[3] - 3.5) < 1e-6)
  assert.equal(breakGroup(g, x => x < -4.8 ? 1 : -1, { ragged: 0 }).children.length, 0)
})
test('in steps the same comes out, with a pause for every mesh and every few hundred triangles', () => {
  const g = wall(), fine = new Mesh(new PlaneGeometry(6, 6, 30, 30), material); fine.name = 'wood'; g.add(fine); const keep = (x, y) => 2 - y, whole = breakGroup(g, keep), steps = breakSteps(g, keep); let n = 0, r
  while (!(r = steps.next()).done) n++
  assert.ok(n >= 10, n + ' pauses'); assert.deepEqual(r.value.children.map(o => [o.name, ...o.geometry.attributes.position.array]), whole.children.map(o => [o.name, ...o.geometry.attributes.position.array]))
})
test('a heap is highest at its cones and debris lies on it', () => {
  const h = heap([[0, 0, 3, 6]]), at = new Matrix4(); assert.ok(h(0, 0) > 2 && h(0, 0) < 4); assert.equal(h(9, 0), 0)
  const kinds = [{ size: [.4, .3, .3], count: 200, colours: [0x888888, 0x999999] }], group = debris(h, [-7, -7, 7, 7], kinds, { seed: 2, ground: () => 10 }), mesh = group.children[0]; assert.equal(mesh.count, 200)
  for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, at); const [x, y, z] = at.elements.slice(12, 15); assert.ok(Math.hypot(x, z) < 6.1 && y > 9.8 && y < 14.5) }
  assert.deepEqual(debris(h, [-7, -7, 7, 7], kinds, { seed: 2, ground: () => 10 }).children[0].instanceMatrix.array, mesh.instanceMatrix.array)
  for (let i = 0; i < 50; i++) { const n = noise3(i * .37, i * .11, -i * .23); assert.ok(n >= 0 && n <= 1) }
})
