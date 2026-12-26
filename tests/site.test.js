import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, DoubleSide, Matrix4, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { Sitework, timberScaffold, billboard, boardStack, brickStack, concreteFrame, derrick, gardenHut, heap, hoarding, lumberStack, openShed, poleScaffold, siteTones, wireFence } from '../src/site/index.js'

const finish = new Proxy({}, { get: () => new MeshBasicMaterial({ side: DoubleSide }) }), front = new Proxy({}, { get: () => new MeshBasicMaterial() })
const hits = (g, from, to) => { g.updateMatrixWorld(true); return new Raycaster(new Vector3(...from), new Vector3(...to).normalize()).intersectObject(g, true) }
const count = s => [...s.geometries().values()].reduce((n, g) => n + g.index.count / 3, 0)
const sound = s => { for (const [name, g] of s.geometries()) { for (const key of ['position', 'normal', 'uv', 'color']) assert.ok(g.attributes[key].array.every(Number.isFinite), `${name}.${key}`); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, `${name} normal`) } }
/** Faces and normals must agree, otherwise parts vanish or are lit from behind. */
const wound = s => { const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3(); for (const [name, g] of s.geometries()) { const p = g.attributes.position, N = g.attributes.normal, q = g.index; let bad = 0; for (let i = 0; i < q.count; i += 3) { const [x, y, z] = [q.getX(i), q.getX(i + 1), q.getX(i + 2)]; a.fromBufferAttribute(p, x); b.fromBufferAttribute(p, y).sub(a); c.fromBufferAttribute(p, z).sub(a); b.cross(c); n.fromBufferAttribute(N, x); if (b.length() > 1e-9 && b.dot(n) < -1e-9) bad++ } assert.equal(bad, 0, `${name} of ${q.count / 3}`) } }

test('every part is finite, wound outwards and the same for the same seed', () => {
  const build = seed => { const s = new Sitework({ seed }); poleScaffold(s, { to: 9, height: 10 }); concreteFrame(s, { to: 12, depth: 9, bays: 3, levels: [4, 7.5, 11], done: i => 3 - i, filled: 2 }); hoarding(s, { to: 9, z: 4 }); brickStack(s, { z: 6 }); boardStack(s, { z: 8 }); heap(s, { x: 20 }); derrick(s, { x: 30, load: true }); return s }
  const a = build(3), b = build(3), c = build(4); sound(a); wound(a)
  const p = s => s.geometries().get('plank').attributes.position.array
  assert.deepEqual(p(a), p(b)); assert.notDeepEqual(p(a), p(c))
})
test('the scaffold stays before the wall and reaches a sloping ground', () => {
  const slope = x => x * -0.08, s = new Sitework({ seed: 2 }); poleScaffold(s, { to: 12, height: 8, ground: slope }); const g = s.toGroup(finish), box = new Box3().setFromObject(g)
  assert.ok(box.min.z > 0); for (let i = 0; i <= 5; i++) { const x = i * 2.4, h = hits(g, [x + 0.01, slope(x) - 2, 1.7], [0, 1, 0])[0]; assert.ok(h && Math.abs(h.point.y - slope(x)) < 0.06, `foot at ${x}`) }
})
test('its decks carry from end to end and lie where it says', () => {
  const s = new Sitework({ seed: 5 }), decks = poleScaffold(s, { to: 11.5, height: 8, missing: 0, ladders: false }), g = s.toGroup(finish); assert.equal(decks.length, 4)
  for (const y of decks) for (let x = 0.2; x < 11.4; x += 0.37) { const h = hits(g, [x, y + 0.5, 0.95], [0, -1, 0]); assert.ok(h.length && Math.abs(h[0].point.y - y) < 0.09, `${x}, ${y}`) }
})
test('a ladder leads through an open hatch to every deck', () => {
  const s = new Sitework({ seed: 5, lashings: false }), decks = poleScaffold(s, { to: 11.5, height: 8, missing: 0 }), g = s.toGroup(finish), w = 11.5 / 5
  decks.forEach((y, j) => {
    const x = ((j + 1) * 2 - 1) % 5 * w + w * 0.34
    // The way up beside the ladder is free, the rungs stand less than 0.35 m apart.
    for (const q of [-0.1, 0.1]) assert.ok(!hits(g, [x + q, y - 0.4, 1.5], [0, 1, 0]).some(h => h.distance < 0.7), `hatch ${j}`)
    const from = j ? decks[j - 1] : 0, rungs = []; for (let k = 0; k < 400; k++) { const h = from + 0.05 + (y - from) * k / 400; if (hits(g, [x, h, 1.62], [0, 0, -1]).some(o => o.distance < 0.6)) rungs.push(h) }
    for (let k = 1; k < rungs.length; k++) assert.ok(rungs[k] - rungs[k - 1] < 0.35); assert.ok(rungs.at(-1) > y - 0.3 && rungs[0] < from + 0.45, `ladder ${j}`)
  })
})
test('the frame has slabs only where they are cast', () => {
  const s = new Sitework(); concreteFrame(s, { to: 12, depth: 9, bays: 3, levels: [4, 7.5], done: i => i ? 1 : 2, filled: 0 }); const g = s.toGroup(front)
  assert.ok(Math.abs(hits(g, [2, 20, -2.1], [0, -1, 0])[0].point.y - 7.5) < 0.01); assert.ok(Math.abs(hits(g, [6, 20, -2.1], [0, -1, 0])[0].point.y - 4) < 0.01)
})
test('brick walls lie in level courses', () => {
  const s = new Sitework(); concreteFrame(s, { to: 5, depth: 9, bays: 1, levels: [4], filled: 1 }); const { position: p, uv, normal: n } = s.geometries().get('brickwork').attributes
  for (let i = 0; i < p.count; i += 4) if (Math.abs(n.getY(i)) < 0.5) assert.ok(Math.abs(Math.abs(uv.getY(i + 2) - uv.getY(i)) - Math.abs(p.getY(i + 2) - p.getY(i))) < 1e-4)
})
test('a hoarding is closed except at its gate', () => {
  const s = new Sitework({ seed: 8 }); hoarding(s, { to: 10, z: 0, gate: [4, 6] }); const g = s.toGroup(finish); let open = 0, seen = 0
  for (let x = 0.1; x < 10; x += 0.043) { const h = hits(g, [x, 1, 3], [0, 0, -1]).length > 0; if (x > 4.02 && x < 5.98) assert.ok(!h, `gate ${x}`); else if (x < 3.98 || x > 6.02) { seen++; if (!h) open++ } } assert.ok(open / seen < 0.06, `${open} of ${seen}`)
})
test('heaps rest at a natural slope and stacks hide no bricks', () => {
  const s = new Sitework(); heap(s, { radius: 3, height: 1.5 }); const box = new Box3().setFromObject(s.toGroup(finish)); assert.ok(box.max.y > 1.1 && box.max.y < 1.8 && box.min.y > -0.1)
  const b = new Sitework(); brickStack(b, { length: 2, width: 1, layers: 14 }); assert.ok(count(b) < 14 * 64 * 12 * 0.8)
})
test('frames move parts and distant scaffolds are cheaper', () => {
  const s = new Sitework().at(new Matrix4().makeTranslation(50, 2, 0)); boardStack(s); const box = new Box3().setFromObject(s.toGroup(finish)); assert.ok(box.min.x > 47 && box.min.y >= 1.99)
  const near = new Sitework(), far = new Sitework({ sides: 5, lashings: false }); for (const q of [near, far]) poleScaffold(q, { to: 14, height: 11 }); assert.ok(count(far) < count(near) * 0.45, `${count(far)} of ${count(near)}`)
  const hook = derrick(new Sitework(), { hook: 3, turn: 0 }).hook; assert.ok(hook[0] > 5 && hook[1] === 3)
})

const down = (g, x, z) => hits(g, [x, 30, z], [0, -1, 0])[0]?.point.y ?? -1
test('yard parts are finite, wound outwards, seeded and within their budgets', () => {
  const parts = [
    [25000, 600, (s, detail) => openShed(s, { length: 36, depth: 15, ends: ['render', 'gable'], detail })],
    [25000, 600, (s, detail) => openShed(s, { length: 36, depth: 9, roof: 'boards', back: 'open', ends: ['boards', 'open'], detail })],
    [6000, 150, (s, detail) => lumberStack(s, { leaning: 3, detail })], [1000, 200, (s, detail) => billboard(s, { detail })]
  ]
  for (const [full, low, part] of parts) for (const [detail, most] of [['full', full], ['low', low]]) {
    const build = seed => { const s = new Sitework({ seed }); part(s, detail); return s }, a = build(3), b = build(3), c = build(4); sound(a); wound(a)
    assert.ok(count(a) <= most, `${count(a)} of ${most}`); assert.deepEqual(a.painted().attributes.color.array, b.painted().attributes.color.array); assert.notDeepEqual(a.painted().attributes.color.array, c.painted().attributes.color.array)
  }
})
test('a shed is closed from above, free below the plate and keeps its walls facing outwards', () => {
  for (const detail of ['full', 'low']) for (const roof of ['felt', 'boards']) {
    const s = new Sitework({ seed: 7 }); openShed(s, { length: 18, depth: 9, eave: 3.6, rise: 1.5, roof, ends: ['boards', 'render'], detail }); const g = s.toGroup(front)
    for (let x = 0.05; x < 18; x += 0.713) for (let z = 0.5; z > -9.5; z -= 0.61) { const h = 3.76 + 1.5 - Math.abs(-z - 4.5) / 3; assert.ok(Math.abs(down(g, x, z) - h) < 0.2, `${detail} ${roof} roof at ${x}, ${z}: ${down(g, x, z)} for ${h}`) }
    // Between the braces a person walks in without touching timber.
    for (let x = 1.4; x < 3; x += 0.31) assert.ok(!hits(g, [x, 3.3, 3], [0, 0, -1]).some(h => h.distance < 5), `headroom at ${x}`)
    for (const [from, to] of [[[-5, 1.93, -3.03], [1, 0, 0]], [[25, 1.93, -3.03], [-1, 0, 0]], [[4.03, 1.93, -15], [0, 0, 1]]]) assert.ok(hits(g, from, to)[0]?.distance < 7.2, `${detail} wall ${from}`)
  }
})
test('light falls through a drying stack, its cover does not let rain in', () => {
  const s = new Sitework({ seed: 6 }), tall = lumberStack(s, { length: 4.5, width: 1.6, layers: 20 }), g = s.toGroup(finish); assert.ok(Math.abs(tall - (0.34 + 20 * 0.055 - 0.025)) < 1e-9)
  for (let j = 2; j < 17; j++) { const y = 0.34 + j * 0.055 + 0.0425; assert.equal(hits(g, [0.45, y, 4], [0, 0, -1]).length, 0, `gap ${j}`); assert.ok(hits(g, [0.45, y - 0.0275, 4], [0, 0, -1]).length, `board ${j}`) }
  for (let x = -2; x < 2; x += 0.23) for (let z = -0.75; z < 0.8; z += 0.067) assert.ok(down(g, x, z) > tall + 0.04, `cover at ${x}, ${z}`)
})
test('a panel is closed before its struts, and tones paint one plain geometry', () => {
  const s = new Sitework(); billboard(s, { width: 6, height: 2, up: 1.5, tint: [1, 0.5, 0.25] }); const g = s.toGroup(front); for (let x = 0.2; x < 6; x += 0.17) assert.ok(hits(g, [x, 2.61, 5], [0, 0, -1])[0].distance < 5.05); assert.equal(hits(g, [1.3, 0.8, 5], [0, 0, -1]).length, 0)
  const p = new Sitework().box('panel', 0, 0, 0, 1, 1, 1, { tint: [1, 0.5, 0.25] }).painted().attributes.color; [1, 0.5, 0.25].forEach((k, i) => assert.ok(Math.abs(p.array[i] - siteTones.panel[i] * k) < 1e-6)); assert.throws(() => new Sitework().box('unknown', 0, 0, 0, 1, 1, 1).painted())
})
test('huts and wire fences are finite, wound outwards, seeded and within their budgets', () => {
  const huts = ['felt', 'boards', 'metal'].flatMap(roof => ['gable', 'lean'].map(form => [8000, 160, (s, detail) => gardenHut(s, { roof, form, pipe: true, detail })]))
  for (const [full, low, part] of [...huts, [5000, 180, (s, detail) => wireFence(s, { to: 10, gate: [4, 5], detail })]]) for (const [detail, most] of [['full', full], ['low', low]]) {
    const build = seed => { const s = new Sitework({ seed }); part(s, detail); return s }, a = build(3); sound(a); wound(a); assert.ok(count(a) <= most, `${count(a)} of ${most}`)
    assert.deepEqual(a.painted().attributes.position.array, build(3).painted().attributes.position.array); assert.notDeepEqual(a.painted().attributes.color.array, build(4).painted().attributes.color.array)
  }
})
test('a hut is closed all round and keeps the rain out', () => {
  for (const detail of ['full', 'low']) for (const form of ['gable', 'lean']) for (const roof of ['felt', 'boards', 'metal']) {
    const s = new Sitework({ seed: 7 }); gardenHut(s, { length: 3.6, depth: 2.8, form, roof, detail }); const g = s.toGroup(finish)
    for (let x = -0.15; x < 3.8; x += 0.171) for (let z = 0.15; z > -3; z -= 0.173) assert.ok(down(g, x, z) > 2, `${detail} ${form} ${roof} roof at ${x}, ${z}`)
    let open = 0, seen = 0; for (const [from, to] of [[[0, 0, 4], [0, 0, -1]], [[0, 0, -7], [0, 0, 1]]]) for (let x = 0.04; x < 3.6; x += 0.061) for (const y of [0.3, 1.2, 1.9]) { seen++; if (!(hits(g, [x, y, from[2]], to)[0]?.distance < 4.3)) open++ }
    assert.ok(open / seen < 0.03, `${open} of ${seen}`)
  }
})
test('a hut stands on sloping ground, its openings never meet and wrong measures are refused', () => {
  const slope = x => x * 0.05, s = new Sitework({ seed: 2 }); gardenHut(s, { length: 4, ground: slope }); const g = s.toGroup(finish); for (const x of [0.4, 3.7]) assert.ok(hits(g, [x, slope(x) + 0.12, 3], [0, 0, -1])[0]?.distance < 3.2, `wall at ${x}`)
  const iron = o => { const q = new Sitework({ seed: 2 }); gardenHut(q, o); return q.geometries().get('iron')?.index.count ?? 0 }; assert.equal(iron({ door: 0.5, window: 0.5 }), iron({ door: 0.5, window: false })); assert.equal(iron({ door: false, window: false }), 0)
  for (const o of [{ length: 1 }, { eave: 1.5 }, { rise: 0 }, { form: 'dome' }, { roof: 'thatch' }, { board: NaN }]) assert.throws(() => gardenHut(new Sitework(), o), RangeError)
  for (const o of [{}, { to: 0.2 }, { to: 5, mesh: 0.01 }, { to: 5, height: 0 }]) assert.throws(() => wireFence(new Sitework(), o), RangeError)
})
test('a wire fence is open at its gate, and its mesh stops at both edges', () => {
  const s = new Sitework({ seed: 4 }); wireFence(s, { to: 10, gate: [4, 5.2], height: 1.2 }); const p = s.geometries().get('iron').attributes.position; let wires = 0
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); wires++; assert.ok(x < 4.01 || x > 5.19, `wire at ${x}`); assert.ok(y > 0.03 && y < 1.2 && x > -0.01 && x < 10.01) } assert.ok(wires > 1000)
})

test('historic scaffold is repeatable and far geometry keeps access with fewer triangles', () => {
  function build(seed, detail) {
    const s = new Sitework({ seed })
    const data = timberScaffold(s, { bays: 2, lifts: 1, form: 'corner', detail, putlogHoles: true, hoist: true, toeBoards: true })
    return { s, data }
  }
  const a = build(9, 'full'), b = build(9, 'full'), c = build(3, 'low')
  for (const { s } of [a, c]) { sound(s); wound(s) }
  assert.deepEqual(a.s.painted().attributes.position.array, b.s.painted().attributes.position.array)
  assert.deepEqual(a.data, c.data)
  assert.ok(count(c.s) < count(a.s) / 8)
  const frame = new Sitework()
  assert.deepEqual(timberScaffold(frame, { decks: false, guards: false, braces: false, lifts: 1 }), { decks: [], ladders: [], holes: [] })
  assert.ok(!frame.sets.has('plank') && frame.sets.has('rope'))
  assert.throws(() => timberScaffold(frame, { bays: 1, ladderBays: [1] }), RangeError)
  assert.throws(() => timberScaffold(frame, { bay: 1.8 }), RangeError)
})
