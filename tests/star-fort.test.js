import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { fields } from '../demo/fort-fields.js'
import { Stonework, offset, planeMap, starFort, starFortPlan } from '../src/castle/index.js'

const town = [[-150, -260], [178, -244], [331, -20], [182, 232], [-106, 291], [-305, 61]]
const delta = (a, b) => a.map((v, i) => v - b[i])
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)

test('first system construction measures from salient to salient', () => {
  for (const [sides, ratio] of [[4, 8], [5, 7], [6, 6], [9, 6]]) {
    const { trace } = starFortPlan({ sides, sideLength: 360 })
    const [a, shoulder, corner, , opposite, b] = trace
    const face = delta(shoulder, a), flank = delta(corner, shoulder), line = delta(opposite, b)
    near(Math.hypot(...face), 108)
    near(face[1] / face[0] * 180, 360 / ratio)
    near(flank[0] * line[0] + flank[1] * line[1], 0)
    near(delta(corner, b)[0] * line[1], delta(corner, b)[1] * line[0])
  }
})

test('custom fronts, deterministic geometry and cheaper distance models', () => {
  const options = { outline: [...town, town[0]], defenceAngle: [16, 17, 18, 19, 17, 16], wet: false, ravelins: true, orillons: true }
  function build(detail, seed = 12) {
    const s = new Stonework(), p = starFort(s, { ...options, detail, seed })
    assert.deepEqual(p.tips, town)
    assert.equal(p.islands.length, 5)
    assert.equal(s.sets.has('water'), false)
    const geometries = s.geometries()
    for (const g of geometries.values()) for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite))
    return { triangles: [...geometries.values()].reduce((n, g) => n + g.index.count / 3, 0), uv: geometries.get('stone').attributes.uv.array }
  }
  const low = build('low')
  assert.deepEqual(build('low'), low)
  assert.notDeepEqual(build('low', 1).uv, low.uv)
  assert.ok(build('full').triangles > low.triangles)
  assert.ok(build('far').triangles < low.triangles / 3)
  assert.throws(() => starFortPlan({ sides: 3 }), RangeError)
  assert.throws(() => starFortPlan({ defenceAngle: NaN }), RangeError)
})

// Keep every triangle whose x/z bounds touch the run, including both landings.
// Reuse the original vertices and winding for the ray test.
function routeIndices(g, indices, from, to) {
  const pos = g.attributes.position.array, keep = []
  const x = Math.min(from[0], to[0]) - 1, X = Math.max(from[0], to[0]) + 1
  const z = Math.min(from[2], to[2]) - 1, Z = Math.max(from[2], to[2]) + 1
  for (let k = 0; k < indices.length; k += 3) {
    const a = indices[k] * 3, b = indices[k + 1] * 3, c = indices[k + 2] * 3
    if (Math.min(pos[a], pos[b], pos[c]) > X || Math.max(pos[a], pos[b], pos[c]) < x) continue
    if (Math.min(pos[a + 2], pos[b + 2], pos[c + 2]) > Z || Math.max(pos[a + 2], pos[b + 2], pos[c + 2]) < z) continue
    keep.push(indices[k], indices[k + 1], indices[k + 2])
  }
  g.setIndex(keep)
}

test('walk from the covered way through the gate and climb every ramp and stair', () => {
  const material = new MeshBasicMaterial({ side: DoubleSide })
  for (const options of [{}, { sides: 6, orillons: true, ravelins: true, detail: 'low' }, { outline: town, wet: false, town: true, ravelins: true }]) {
    const s = new Stonework(), { routes } = starFort(s, { ...options, town: 'dense' })
    const group = s.toGroup(new Proxy({}, { get: () => material }))
    const indices = group.children.map(m => m.geometry.index.array)
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2.2)
    assert.equal(routes.length, 1 + (options.outline?.length ?? options.sides ?? 5) * 2)
    for (const { kind, from, to } of routes) {
      const start = new Vector3(...from), end = new Vector3(...to), length = start.distanceTo(end)
      group.children.forEach((m, i) => routeIndices(m.geometry, indices[i], from, to))
      let previous = from[1]
      for (let d = -.45; d < length + .5; d += .21) {
        ray.ray.origin.lerpVectors(start, end, d / length)
        const height = Math.min(to[1], Math.max(0, ray.ray.origin.y))
        ray.ray.origin.y = height + 1.95
        const hit = ray.intersectObject(group)[0]
        assert.ok(hit && Math.abs(hit.point.y - height) < .22 && Math.abs(hit.point.y - previous) < .22, kind + ' at ' + d)
        previous = hit.point.y
      }
    }
  }
})

test('the counterscarp clears the shoulders throughout the supported scale range', () => {
  for (const sides of [4, 5, 6, 24]) for (const sideLength of [180, 350, 800]) {
    const { trace, counter } = starFortPlan({ sides, sideLength, ravelins: true })
    for (let i = 0; i < sides; i++) {
      const [x, z] = trace[5 * i + 1]
      for (let j = 0; j < counter.length; j++) {
        const a = counter[j], [dx, dz] = delta(counter[(j + 1) % counter.length], a)
        const u = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)
        const t = Math.max(0, Math.min(1, u))
        assert.ok(Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) > 15)
      }
    }
  }
  assert.throws(() => starFortPlan({ outline: [town[0], town[2], town[1], town[3]] }), RangeError)
})

test('town blocks and service buildings retain their surveyed positions at distance', () => {
  const options = { outline: town, town: true, wet: false, ravelins: true, seed: 33 }
  const s = new Stonework(), { court, tips } = starFort(s, { ...options, detail: 'low' })
  const distant = starFort(new Stonework(), { ...options, detail: 'far' })
  assert.deepEqual(tips, town)
  assert.deepEqual(court, distant.court)
  for (const kind of ['barracks', 'magazine', 'arsenal', 'command', 'chapel']) {
    assert.ok(court.plots.some(p => p.type === kind))
  }
  assert.equal(court.plots.filter(p => p.type === 'house').length, 56)
  assert.ok(s.sets.has('canopy') && s.sets.has('scarp') && !s.sets.has('water'))
  const plain = starFort(new Stonework(), { ...options, detail: 'far', town: false })
  assert.ok(plain.court.plots.every(p => p.type !== 'house'))
})

test('dense sites separate building footprints and connect wet sites to an inlet', () => {
  for (const site of [{}, { sides: 6, orillons: true, ravelins: true }, { outline: town, wet: false, ravelins: true }]) {
    const options = { ...site, town: 'dense', detail: 'far' }
    const { court, inlet, counter } = starFort(new Stonework(), options)
    assert.equal(!!inlet, site.wet !== false)
    if (inlet) {
      const i = counter.indexOf(inlet[0])
      assert.ok(i >= 3)
      assert.equal(inlet[1], counter[(i + 1) % counter.length])
    }
    assert.ok(court.plots.filter(p => p.type === 'house').length > 56)
    assert.ok(court.plots.filter(p => p.type === 'magazine').length > 1)
    const separate = (a, b) => a.some(([x, z], i) => {
      const [u, v] = a[(i + 1) % 4]
      return b.every(([r, s]) => (r - x) * (v - z) - (s - z) * (u - x) >= 0)
    })
    for (const [i, { quad: a }] of court.plots.entries()) for (const { quad: b } of court.plots.slice(i + 1))
      assert.ok(separate(a, b) || separate(b, a), 'building footprints intersect')
  }
})

test('the example keeps woodland and village outside the glacis on all three sites', () => {
  // Exercise the survey and mesh assembly without rasterising the field map.
  const ctx = new Proxy({}, { get: () => () => {} })
  const canvas = { getContext: () => ctx }
  const material = new MeshBasicMaterial(), materials = new Proxy({}, { get: () => material })
  for (const site of [{}, { sides: 6, orillons: true, ravelins: true }, { outline: town, wet: false, ravelins: true }]) {
    const plan = starFort(new Stonework(), { ...site, detail: 'far' })
    const { curtain, ditch } = plan.fronts[0]
    const terrain = fields(planeMap(...curtain), ditch, plan, materials, canvas)
    const belt = Math.max(...offset(plan.counter, 46).map(([x, z]) => Math.hypot(x, z))) + 35
    const trees = terrain.children.filter(m => m.isInstancedMesh)
    assert.ok(trees.length && trees.every(m => m.count > 0))
    for (const mesh of trees) {
      const m = mesh.instanceMatrix.array
      for (let i = 0; i < m.length; i += 16) assert.ok(Math.hypot(m[i + 12], m[i + 14]) > belt)
    }
    const village = terrain.children.find(m => m.isGroup && m.getObjectByName('tiles'))
    assert.ok(village)
    for (const mesh of village.children) {
      const p = mesh.geometry.attributes.position
      for (let i = 0; i < p.count; i++) assert.ok(Math.hypot(p.getX(i), p.getZ(i)) > belt)
    }
    assert.equal(!!terrain.getObjectByName('water'), site.wet !== false)
  }
})
