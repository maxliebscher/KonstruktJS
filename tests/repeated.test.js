import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, Mesh, Raycaster, Vector3 } from 'three'
import { prepareStructure } from 'konstruktjs'
import { example, modelOptions, terrain } from '../demo/catalog.js'
import { measure } from '../tools/measure-catalog.mjs'
import { sample, signature } from './catalog-geometry.js'

function kitFor(kind) {
  const e = example(kind)
  if (kind === 'yardFence') {
    e.points = [{ x: 0, z: 0 }, { x: 24, z: 0 }]
    e.options.gate = 'none'
    e.slope = 0
  }
  return prepareStructure(kind, e.points, modelOptions(e), terrain(e.slope, kind, e.points, e.options))
}

const first = { id: 'a', matrix: new Matrix4() }
const second = { id: 'b', matrix: new Matrix4().makeRotationZ(.14).setPosition(40, 4, -2) }

for (const [kind, role] of [
  ['raisedBed', 'plank'], ['planter', 'bolt'], ['yardFence', 'rail'], ['shelter', 'roof-slate'],
  ['pavilion', 'deck-board'], ['suspensionBridge', 'guard-binding'], ['playTower', 'deck-board'],
  ['clothesline', 'line'], ['roseArch', 'diamond'], ['climbingNet', 'knot'], ['balanceBeam', 'dowel'],
  ['estateFence', 'scroll'], ['vineArbor', 'wire-eye'], ['wireTrellis', 'wire-eye'], ['plaza', 'mosaic-sett']
]) test(kind + ' reuses ' + role + ' geometry without changing the model or plot addresses', () => {
  const kit = kitFor(kind)
  try {
    const group = new Group()
    for (const { name, material, geometry, matrix } of kit.resources()) {
      const mesh = new Mesh(geometry, material)
      mesh.name = name
      mesh.applyMatrix4(matrix)
      group.add(mesh)
    }
    const row = kit.instantiate([first])
    const baseline = measure(group), actual = measure(row.group)
    assert.ok(actual.bytes < .95 * baseline.bytes, actual.bytes + ' vs ' + baseline.bytes)
    assert.ok(actual.triangles === baseline.triangles && actual.calls <= 5 && actual.calls === row.stats.batches)
    const a = sample({ group, bounds: kit.bounds }), b = sample(row, kit.bounds)
    assert.ok(a.bounds.every((v, i) => Math.abs(v - b.bounds[i]) < 3e-6))
    for (const [material, area] of Object.entries(a.surface))
      assert.ok(Math.abs(area - b.surface[material]) < 1e-6 * Math.max(1, area), material)
    assert.ok(a.masks.every((mask, i) => signature(mask) === signature(b.masks[i])))
    const pair = kit.instantiate([first, second])
    pair.group.updateMatrixWorld(true)
    assert.ok(pair.stats.instances === 2 && measure(pair.group).triangles === 2 * baseline.triangles)
    const part = kit.plan.parts.find(p => p.role === role)
    const mesh = pair.group.children.find(m => m.name === part.material && m.count > 2)
    assert.ok(!!mesh, role + ' instances')
    // Pick the first face on the last copy of the second plot. The face
    // must resolve in the uncompressed plan after placement and rotation.
    const transform = new Matrix4()
    mesh.getMatrixAt(mesh.count - 1, transform)
    const g = mesh.geometry
    const vertex = i => new Vector3().fromBufferAttribute(g.attributes.position, g.index.getX(i)).applyMatrix4(transform)
    const x = vertex(0), y = vertex(1), z = vertex(2)
    const center = x.clone().add(y).add(z).divideScalar(3)
    const normal = y.sub(x).cross(z.sub(x)).normalize()
    const hit = new Raycaster(center.addScaledVector(normal, .0001), normal.negate(), 0, .0002).intersectObject(mesh)[0]
    assert.ok(hit && pair.ids[hit.instanceId] === 'b' && pair.describe(hit.instanceId).id === 'b')
    assert.ok(kit.plan.parts.some(p => p.material === mesh.name && p.role === role && p.triangleStart === hit.faceIndex))
    let released = 0
    mesh.geometry.addEventListener('dispose', () => released++)
    row.dispose()
    pair.dispose()
    assert.ok(released === 0)
    kit.dispose()
    assert.ok(released === 1)
  } finally { kit.dispose() }
})

test('large rows keep whole plots when instance buffers would outweigh the savings', () => {
  const kit = kitFor('shelter')
  try {
    const placements = Array.from({ length: 100 }, (_, i) => ({ id: String(i), matrix: new Matrix4().makeTranslation(i * 12, 0, 0) }))
    const row = kit.instantiate(placements)
    assert.ok(row.group.children.every(mesh => mesh.count === placements.length))
    assert.ok(row.stats.batches === kit.stats.batches)
    const small = kit.instantiate([first])
    assert.ok(small.group.children.some(mesh => mesh.count > 1))
    const next = kit.instantiate(placements)
    assert.ok(next.stats.batches === row.stats.batches && next.group.children.every(m => m.count === placements.length))
  } finally { kit.dispose() }
})
