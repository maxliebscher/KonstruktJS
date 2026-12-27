import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { Stonework, starFort, starFortPlan } from '../src/castle/index.js'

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

test('walk from the covered way through the gate and climb every ramp and stair', () => {
  const material = new MeshBasicMaterial({ side: DoubleSide })
  for (const options of [{}, { outline: town, wet: false, detail: 'low' }]) {
    const s = new Stonework(), { routes } = starFort(s, options)
    const group = s.toGroup(new Proxy({}, { get: () => material }))
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2.2)
    assert.equal(routes.length, 1 + (options.outline?.length ?? 5) * 2)
    for (const { kind, from, to } of routes) {
      const start = new Vector3(...from), end = new Vector3(...to), length = start.distanceTo(end)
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
