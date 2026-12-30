import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { createAssemblyRig, prepareStructure } from 'konstruktjs'

export const vec = p => new Vector3().copy(p)
export const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, a + ' differs from ' + b)
export const axis = length => [{ x: -length / 2, z: 0 }, { x: length / 2, z: 0 }]

// Check the actual indexed triangles, including small ironwork at a
// distant survey origin. A matching bounding box alone misses inverted caps.
export function checkSolids(model) {
  const { group, plan, stats } = model
  const meshes = new Map(group.children.map(m => [m.name, m]))
  const offsets = new Map(), a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(), t = new Vector3()
  assert.equal(meshes.size, stats.batches)
  assert.equal(new Set(plan.parts.map(p => p.id)).size, plan.parts.length)
  for (const p of plan.parts) {
    const mesh = meshes.get(p.material), g = mesh.geometry
    assert.equal(p.triangleStart, offsets.get(mesh) ?? 0, p.id)
    assert.ok(p.triangleCount > 0)
    const end = p.triangleStart + p.triangleCount
    offsets.set(mesh, end)
    for (let i = 3 * p.triangleStart; i < end * 3; i += 3) {
      n.set(0, 0, 0)
      for (let j = 0; j < 3; j++) {
        const index = g.index?.array[i + j] ?? i + j
        const point = [a, b, c][j].fromBufferAttribute(g.attributes.position, index).add(mesh.position)
        t.fromBufferAttribute(g.attributes.normal, index)
        near(t.length(), 1, .001)
        n.add(t)
        for (const k of ['x', 'y', 'z'])
          assert.ok(point[k] >= p.bounds.min[k] - 2e-5 && point[k] <= p.bounds.max[k] + 2e-5, p.id)
      }
      assert.ok(b.sub(a).cross(c.sub(a)).dot(n) > 1e-11, p.id + ' winding')
    }
  }
  assert.equal([...offsets.values()].reduce((a, b) => a + b, 0), stats.triangles)
  const rig = createAssemblyRig(model, { progress: .4 })
  rig.setProgress(1)
  assert.equal(rig.placed, plan.parts.length)
  rig.dispose()
}

export function instances(kind, points, options, site, compare) {
  const template = prepareStructure(kind, points, options, site)
  const matrix = new Matrix4().makeRotationY(.445).setPosition(31, 17, -25)
  try {
    for (const detail of ['full', 'low']) {
      const row = template.instantiate([{ id: 'a', matrix: new Matrix4() }, { id: 'b', matrix }], detail)
      assert.ok(row.group.children.every(o => o.isInstancedMesh && o.count === 2))
      assert.equal(row.stats.batches, row.group.children.length)
      assert.equal(row.stats.triangles, 2 * row.plan.parts.reduce((n, p) => n + p.triangleCount, 0))
      compare(row.plan, row.describe(1, () => false), matrix)
      row.dispose()
    }
  } finally { template.dispose() }
}
