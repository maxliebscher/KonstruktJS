import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MeshStandardMaterial } from 'three'
import { ArcFrame, FacadeMesh, Frame, dressing, inset, layStones, planCourses, planHip, planVoussoirs } from '../src/facade/index.js'

const area = p => Math.abs(p.reduce((sum, a, i) => { const b = p[(i + 1) % p.length]; return sum + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
const total = stones => stones.reduce((sum, s) => sum + area(s.outline), 0), levels = [0, .4, .8, 1.2, 1.6, 2, 2.4, 2.8, 3.2]
const vertices = (mesh, visit) => { const p = mesh.zones.get('stone').position; for (let i = 0; i < p.length; i += 3) visit(p[i], p[i + 1], p[i + 2]) }

test('courses fill the wall and break joint', () => {
  const plan = planCourses({ s0: 0, s1: 6, levels, joint: 0 })
  assert.ok(Math.abs(total(plan) - 6 * 3.2) < 1e-6); assert.deepEqual(plan, planCourses({ s0: 0, s1: 6, levels, joint: 0 }))
  assert.notDeepEqual(plan, planCourses({ s0: 0, s1: 6, levels, joint: 0, seed: 2 }))
  const ends = c => plan.filter(s => s.course === c).map(s => Math.max(...s.outline.map(p => p[0]))).slice(0, -1)
  for (let c = 1; c < 8; c++) for (const a of ends(c)) assert.ok(ends(c - 1).every(b => Math.abs(a - b) > .1), 'joint over joint')
  assert.ok(total(planCourses({ s0: 0, s1: 6, levels, joint: .01 })) / 19.2 > .95)
  assert.equal(planCourses({ s0: 0, s1: 6, levels, length: Infinity }).length, 8)
})
test('stones are cut to openings and slopes', () => {
  for (const [head, rise, hole] of [['flat', 0, 1.4 * 2], ['round', .7, 1.4 * 1.3 + Math.PI * .49 / 2], ['segment', .3, 0]]) {
    const plan = planCourses({ s0: 0, s1: 6, levels, joint: 0, openings: [{ s: 3, y: .5, w: 1.4, h: 2, head, rise }] })
    if (hole) assert.ok(Math.abs(total(plan) - 19.2 + hole) < .03, head + total(plan))
    for (const { outline } of plan) for (const [s, y] of outline) assert.ok(!(Math.abs(s - 3) < .69 && y > .51 && y < 1.75), `${head} ${s} ${y}`)
  }
  for (const { outline } of planCourses({ s0: 0, s1: 6, levels, planes: [[.6, .8, 3]] })) for (const [s, y] of outline) assert.ok(.6 * s + .8 * y < 3 + 1e-6)
})
test('wedge stones keep between their radii, also below a level bed', () => {
  const plan = planVoussoirs({ s: 2, y: 1, r0: 1, r1: 1.5, count: 9 })
  assert.equal(plan.length, 9); assert.ok(Math.abs(total(plan) - Math.PI * 1.25 / 2) < .04)
  for (const { outline } of plan) for (const [s, y] of outline) { const q = Math.hypot(s - 2, y - 1); assert.ok(q > .995 && q < 1.501) }
  for (const { outline } of planVoussoirs({ r0: 1, r1: 1.4, count: 9, top: 1.5, steep: .4, limit: 1.6 })) for (const [s, y] of outline) assert.ok(y < 1.5 + 1e-6 && Math.abs(s) < 1.6 + 1e-6)
})
test('every dressing is finite, looks out and keeps its depth', () => {
  for (const frame of [new Frame([0, 0], [6, 0]), new ArcFrame([0, 0], [6, 0], -.8)]) for (const dress of ['plain', 'cushion', 'boss', 'diamond']) {
    const m = new FacadeMesh(), count = layStones(m, frame, planCourses({ s0: 0, s1: 6, levels: [0, .45, .9], openings: [{ s: 3, y: -1, w: 1, h: 1.6, head: 'round' }] }), { d0: -.1, d1: .15, dress, uneven: 0 })
    assert.ok(count > 10)
    const { position: p, normal: n, uv, color } = m.zones.get('stone'); for (const list of [p, n, uv, color]) assert.ok(list.every(Number.isFinite))
    for (let i = 0; i < p.length; i += 9) { // triangles and normals agree
      const u = [0, 1, 2].map(k => p[i + 3 + k] - p[i + k]), w = [0, 1, 2].map(k => p[i + 6 + k] - p[i + k]), c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...c)
      if (l > 1e-6) assert.ok((c[0] * n[i] + c[1] * n[i + 1] + c[2] * n[i + 2]) / l > .2, dress)
    }
    if (!frame.split) { let far = -1; vertices(m, (x, y, z) => { far = Math.max(far, z); assert.ok(z > -.1001) }); assert.ok(Math.abs(far - .15) < 1e-6, dress + far) }
  }
})
test('hipped stones cover their outline and peak at the rise', () => {
  const { faces } = planHip([[0, 0], [1, 0], [1, .4], [0, .4]], { rise: .15, margin: 0 }), flat = faces.map(f => f.map(p => p.slice(0, 2)))
  assert.equal(faces.length, 4); assert.ok(Math.abs(flat.reduce((sum, p) => sum + area(p), 0) - .4) < 1e-6); assert.ok(Math.abs(Math.max(...faces.flat().map(p => p[2])) - .15) < 1e-4)
  assert.equal(planHip([[0, 0], [1, 0], [1, .4], [0, .4]], { blunt: .4 }).faces.length, 5)
  assert.ok(planHip([[0, 0], [1, 0], [1, .03], [0, .03]]).foot.length > 2, 'a sliver keeps a face')
})
test('a wide margin does not fold over beside an arch', () => {
  const stones = planCourses({ s0: 0, s1: 4, levels, openings: [{ s: 2, y: .3, w: 1.6, h: 2, head: 'segment', rise: .3 }] }); let cut = 0
  for (const { outline } of stones) for (const q of [.01, .04, .09]) {
    const p = inset(outline, q); if (!p) continue
    assert.equal(p.length, outline.length); if (outline.length > 5) cut++
    const o = p.filter((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6 })
    for (let i = 0; i < o.length; i++) for (let k = i + 2; k < o.length; k++) { // no two edges cross
      if (i === 0 && k === o.length - 1) continue
      const [a, b, c, d] = [o[i], o[i + 1], o[k], o[(k + 1) % o.length]], side = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])
      assert.ok(!(side(a, b, c) * side(a, b, d) < -1e-14 && side(c, d, a) * side(c, d, b) < -1e-14), 'edges cross at ' + q)
    }
  }
  assert.ok(cut > 5); assert.equal(inset([[0, 0], [1, 0], [1, .1], [0, .1]], .06), null)
})
test('single stones take their own tone; other parts of the zone stay white', () => {
  const m = new FacadeMesh(), f = new Frame([0, 0], [6, 0]); m.box(f, 0, 1, -1, 0, 0, .1, 'stone'); const white = m.zones.get('stone').position.length
  layStones(m, f, planCourses({ s0: 0, s1: 6, levels }), { tone: .4 }); m.box(f, 0, 1, 4, 5, 0, .1, 'stone')
  const c = m.zones.get('stone').color; assert.ok(c.slice(0, white).every(v => v === 1)); assert.equal(c.at(-1), 1); assert.ok(new Set(c).size > 40); assert.equal(c.length, m.zones.get('stone').position.length)
  assert.equal(m.toGroup({ stone: new MeshStandardMaterial({ vertexColors: true }) }).children[0].geometry.attributes.color.count, c.length / 3)
  const plain = new FacadeMesh().box(f, 0, 1, 0, 1, 0, .1, 'stone')
  assert.equal(plain.toGroup({ stone: new MeshStandardMaterial() }).children[0].geometry.attributes.color, undefined)
  assert.ok(plain.toGroup({ stone: new MeshStandardMaterial({ vertexColors: true }) }).children[0].geometry.attributes.color, 'a coloured material needs the attribute')
})
test('wrong input is refused', () => {
  assert.throws(() => planCourses({ s0: 0, s1: 1, levels: [0, 0] }), RangeError); assert.throws(() => planCourses({ s0: 1, s1: 1, levels }), RangeError)
  assert.throws(() => planCourses({ s0: 0, s1: 3, levels, openings: [{ s: 1, y: 0, w: 1, h: 2, head: 'pointed' }] }), RangeError)
  assert.throws(() => planVoussoirs({ r0: 1, r1: 1 }), RangeError); assert.throws(() => dressing('rubble'), RangeError)
  assert.throws(() => layStones(new FacadeMesh(), new Frame([0, 0], [1, 0]), [], { d0: 0, d1: 0 }), RangeError)
})
