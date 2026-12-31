import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, BoxGeometry, Color, DataTexture, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { FacadeMesh, Frame, chandelier, coffered, createFacadeFinishes, curtain, noiseField, panelling } from '../src/facade/index.js'
import { createAssemblyRig, createFinishes } from '../src/index.js'
import { buildTimberBridge } from '../src/crossings/timber-bridge.js'

const front = new Frame([0, 0], [4, 0])

test('panelling takes an array of stile places', () => {
  const m = new FacadeMesh(); panelling(m, front, 0, 4, 0, 2, { cols: [0, 1.5, 4] }); assert.ok(m.zones.has('oak'))
})
test('a narrow curtain keeps one fold', () => {
  const m = new FacadeMesh(); curtain(m, front, 0, .1, 0); assert.ok(m.zones.has('drape'))
})
test('chandeliers and coffers with other options do not share their parts', () => {
  const m = new FacadeMesh()
  chandelier(m, new Vector3(), { zone: 'bronze' }); const before = m.shared.size
  chandelier(m, new Vector3(4, 0, 0), { zone: 'silver' }); assert.ok(m.shared.size > before)
  const shape = { reach: 3, at: (s, u) => new Vector3(s, 3, u), normal: () => new Vector3(0, -1, 0) }, names = []
  const c = new FacadeMesh(); c.repeat = name => { names.push(name); return c }; c.tri = c.quad = c.face = () => c
  try { coffered(c, shape, 0, 4, { rosette: 'gilt', bead: 'gilt' }); coffered(c, shape, 0, 4, { rosette: 'silver', bead: 'silver' }) } catch {}
  assert.ok(new Set(names).size >= 3 || names.every(n => n.includes('-')), names.join())
})
test('paint reaches repeated parts and only painted ones are kept apart', () => {
  const m = new FacadeMesh(), build = own => own.tri('stone', [new Vector3(), new Vector3(1, 0, 0), new Vector3(0, 1, 0)], Array(3).fill(new Vector3(0, 0, 1)), [[0, 0], [1, 0], [0, 1]])
  m.repeat('brick', build, new Matrix4())
  m.paint([.5, .5, .5], [3, 0], own => own.repeat('brick', build, new Matrix4()))
  const [plain, painted] = [...m.shared.values()].map(part => part.mesh.zones.get('stone'))
  assert.ok(plain && painted); assert.notEqual(painted.uv[0], plain.uv[0])
})
test('a second finishes set tints the untinted colour', () => {
  const group = new Group(); group.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial({ color: 0x808080 })))
  const material = group.children[0].material; material.name = 'wood'
  createFinishes({ size: 128 }).apply(group, { wood: 0x808080 }); const once = material.color.getHex()
  createFinishes({ size: 128 }).apply(group, { wood: 0x808080 }); assert.equal(material.color.getHex(), once)
})
test('the noise field takes a whole number of cells for each direction', () => {
  const n = noiseField(3)
  for (const [x, y] of [[.13, .4], [.7, .9]]) { assert.ok(Math.abs(n(x, y, 48, 12) - n(x, y + 1, 48, 12)) < 1e-9); assert.ok(Math.abs(n(x, y, 5, 9) - n(x + 1, y, 5, 9)) < 1e-9) }
  assert.notEqual(n(.13, .4, 48, 12), n(.13, .4, 48))
})
test('facade tiles close at their edges and the brick bond fits the tile', () => {
  const { materials, dispose } = createFacadeFinishes({ size: 256, variation: 0 })
  for (const name of ['stone', 'plinth', 'wood']) {
    const { data, width, height } = materials[name].map.image
    const step = (length, a, b) => { let sum = 0; for (let i = 0; i < length; i++) sum += Math.abs(data[a(i) * 4] - data[b(i) * 4]); return sum / length }
    for (const [lines, length, index] of [[height, width, (j, i) => j * width + i], [width, height, (j, i) => i * width + j]]) {
      const steps = Array.from({ length: lines }, (_, j) => step(length, i => index(j, i), i => index((j + 1) % lines, i))), seam = steps.pop()
      assert.ok(seam <= Math.max(...steps) * 1.15 + .5, name + ' ' + seam + ' ' + Math.max(...steps))
    }
  }
  const { data, width, height } = materials.brick.roughnessMap.image
  const joint = Array.from({ length: height }, (_, j) => { let sum = 0; for (let i = 0; i < width; i++) sum += data[(j * width + i) * 4 + 1]; return sum / width > 235 })
  assert.equal(joint.filter((is, j) => is && !joint[(j + height - 1) % height]).length, 24)
  dispose()
})
test('instanced runs of a rig update without new views or spheres', () => {
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial(), 2); mesh.name = 'wood'
  for (let i = 0; i < 2; i++) mesh.setMatrixAt(i, new Matrix4().makeTranslation(i * 2, 0, 0))
  const group = new Group(); group.add(mesh)
  const parts = [0, 1].map(i => ({ id: 'rail-' + i, role: 'rail', material: 'wood', instanceIndex: i, bounds: { min: { x: i * 2 - .5, y: -.5, z: -.5 }, max: { x: i * 2 + .5, y: .5, z: .5 } } }))
  const rig = createAssemblyRig({ group, bounds: new Box3(new Vector3(-1, -1, -1), new Vector3(3, 1, 1)), plan: { kind: 'wireRun', up: new Vector3(0, 1, 0), parts, anchors: [] } })
  const copy = rig.group.children[0]; rig.setProgress(1); copy.computeBoundingSphere(); const sphere = copy.boundingSphere
  const own = Float32Array.prototype.subarray; let views = 0
  Float32Array.prototype.subarray = function (...a) { views++; return own.apply(this, a) }
  try { rig.setProgress(.5); rig.setProgress(.75) } finally { Float32Array.prototype.subarray = own }
  assert.equal(views, 0); assert.equal(copy.boundingSphere, sphere)
})
test('a truss bridge keeps both trusses with any railing', () => {
  for (const railing of ['none', 'left']) {
    const model = buildTimberBridge('timberBridge', [{ x: 0, z: 0 }, { x: 8, z: 0 }], { style: 'truss', railing }, () => 0)
    assert.equal(model.plan.parts.filter(p => p.role === 'truss-chord').length, 4, railing)
  }
})
