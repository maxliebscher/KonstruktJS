import test from 'node:test'
import assert from 'node:assert/strict'
import { CylinderGeometry, PerspectiveCamera, Vector3 } from 'three'
import { Frame, openingOutline } from 'konstruktjs/facade'
import { createPlaster, createPlasterPanel, createPlasterSet, createPlasterWall, createSillStreaks, openingBand, pickPlasters, plasterAge, plasterDetail, plasterEdges, plasterFinishes, plasterNames, plasterRelief, plasterTile, plasterWeathering, tileNames, wallUVs } from 'konstruktjs/plaster'

const set = createPlasterSet(), make = o => createPlaster({ detail: 'low', shared: set, ...o }), front = new Frame([0, 0], [4, 0]), rect = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]], hole = openingOutline({ s: 1.7, y: 1, w: .9, h: 1.6 })
const points = g => { const p = g.attributes.position, n = g.index?.count ?? p.count; return Array.from({ length: n }, (_, i) => new Vector3().fromBufferAttribute(p, g.index ? g.index.getX(i) : i)) }
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`)

test('Every finish carries period, region and use', () => {
  assert.equal(plasterNames.length, 22)
  for (const n of plasterNames) { const f = plasterFinishes[n]; assert.ok(f.german && f.uses.length && f.regions.length && tileNames.includes(f.tile), n); assert.ok(f.span[0] <= f.peak[0] && f.peak[0] < f.peak[1] && f.peak[1] <= f.span[1], n) }
})
test('A year, a region and a use find finishes', () => {
  const list = pickPlasters({ year: 1900, use: 'tenement' }), names = list.map(x => x.name)
  assert.ok(names.indexOf('combed') < 8 && list.every((x, i) => !i || x.score <= list[i - 1].score)); assert.ok(!pickPlasters({ year: 1850 }).some(x => x.name === 'erlwein'))
  assert.equal(pickPlasters({ year: 1910, region: 'Dresden', use: 'school' })[0].name, 'erlwein'); assert.ok(pickPlasters({ sure: true }).every(x => plasterFinishes[x.name].sure))
})
test('Tiles repeat from their seed and close at their edges', () => {
  for (const name of tileNames) {
    const n = 128, a = plasterTile(name, { size: n }), z = (i, j) => a.data[((j % n) * n + i % n) * 4 + 2], jump = f => Array.from({ length: n }, (_, k) => { let s = 0; for (let m = 0; m < n; m++) s += Math.abs(f(k, m) - f(k + 1, m)); return s / n })
    assert.ok(a.relief > .0002 && a.relief < .05, `${name} relief ${a.relief}`)
    // The step across the edge of a tile stays in the range of the steps inside it.
    for (const steps of [jump(z), jump((k, m) => z(m, k))]) { const seam = steps.pop(); assert.ok(seam < Math.max(...steps) * 1.3, `${name} seam ${seam}`) }
  }
  const key = seed => plasterTile('stippled', { size: 128, seed }).data.join(); assert.equal(key(3), key(3)); assert.notEqual(key(3), key(4)); assert.deepEqual(plasterAge({ size: 64 }).data, plasterAge({ size: 64 }).data)
})
test('A set stores each finish once and counts its memory', () => {
  const own = createPlasterSet(), a = createPlaster({ finish: 'combed', detail: 'low', shared: own }), before = own.bytes, b = createPlaster({ finish: 'combed', detail: 'low', shared: own, seed: 9 }); assert.equal(a.tile, b.tile); assert.equal(own.bytes, before)
  near(before, (256 * 256 * 4 * 2 + 128 * 128 * 4) * 4 / 3, 1); b.setAge({ loss: .3 }); assert.ok(own.bytes > before); own.dispose(); assert.equal(own.bytes, 0)
})
test('Ageing controls are separate and checked', () => {
  const p = make({ weathering: 'new' }); assert.ok(Object.values(p.age).every(v => v === 0)); p.setAge({ damp: .5 }); assert.equal(p.age.damp, .5); assert.equal(p.age.cracks, 0)
  assert.deepEqual(make({ weathering: 'heavy', age: { loss: 0 } }).age, { ...plasterWeathering.heavy, loss: 0 }); assert.throws(() => p.setAge({ damp: 2 }), RangeError); assert.throws(() => p.setAge({ rust: .1 }), RangeError)
})
test('Relief keeps to the front, leaves openings free and faces outwards', () => {
  const plaster = make({ finish: 'diamondAshlar' }), a = plaster.ashlar, mesh = plasterRelief({ frame: front, outline: rect(4, 3), holes: [hole], plaster }), v = points(mesh.geometry); let area = 0
  for (let i = 0; i < v.length; i += 3) {
    const [p, q, r] = v.slice(i, i + 3), n = q.clone().sub(p).cross(r.clone().sub(p)), c = p.clone().add(q).add(r).divideScalar(3); area += n.z / 2; assert.ok(n.z > -1e-9)
    assert.ok(!(c.x > 1.26 && c.x < 2.14 && c.y > 1.01 && c.y < 2.59), `Triangle in the opening at ${c.toArray()}`)
  }
  near(area, 4 * 3 - .9 * 1.6, 1e-4); for (const p of v) assert.ok(p.x > -1e-6 && p.x < 4 + 1e-6 && p.z > -a.depth - 1e-6 && p.z < a.rise + 1e-6)
})
test('Joints of two fronts meet in the corner', () => {
  const plaster = make({ finish: 'groovedRustication' }), side = new Frame([4, 0], [4, -3]), A = plasterRelief({ frame: front, outline: rect(4, 2), holes: [hole], plaster, corners: [{ s: 4, normal: [1, 0, 0] }] }), B = plasterRelief({ frame: side, outline: rect(3, 2), plaster, corners: [{ s: 0, normal: [0, 0, 1] }] })
  // No point of either front may lie outside the plane that halves the corner, and both reach it at the joint floor.
  const d = plaster.ashlar.depth, a = points(A.geometry), b = points(B.geometry); for (const p of a) assert.ok(p.x - 4 <= p.z + 1e-6); for (const p of b) assert.ok(p.z <= p.x - 4 + 1e-6)
  for (const list of [a, b]) assert.ok(list.some(p => Math.abs(p.x - 4 + d) < 1e-6 && Math.abs(p.z + d) < 1e-6))
})
test('Wedges replace the level blocks round an arch', () => {
  const arched = openingOutline({ s: 2, y: .5, w: 1, h: 2, head: 'round' }), arches = [{ s: 2, y: 2, r: .5, width: .4, stones: 7 }], sum = v => { let a = 0; for (let i = 0; i < v.length; i += 3) a += v[i + 1].clone().sub(v[i]).cross(v[i + 2].clone().sub(v[i])).z / 2; return a }, hole = Math.abs(arched.reduce((a, p, i) => { const q = arched[(i + 1) % arched.length]; return a + (p[0] * q[1] - q[0] * p[1]) / 2 }, 0))
  for (const finish of ['ashlar', 'diamondAshlar', 'groovedRustication']) {
    const plaster = make({ finish }), v = points(plasterRelief({ frame: front, outline: rect(4, 4), holes: [arched], plaster, arches }).geometry); near(sum(v), 16 - hole, 1e-3); assert.ok(v.every(p => p.toArray().every(Number.isFinite)))
    const wall = createPlasterWall({ frame: front, outline: rect(4, 4), holes: [arched], plaster, arches, reveal: 0 }), far = wall.group.children.find(c => c.name === 'far').children; near(far.reduce((a, m) => a + sum(points(m.geometry)), 0), 16 - hole, 1e-3)
  }
  assert.throws(() => plasterRelief({ frame: front, outline: rect(4, 4), plaster: make({ finish: 'ashlar' }), arches: [{ s: 2, y: 2, r: 0 }] }), RangeError)
})
test('Pointed arches meet in an upright joint and hairlines are cut round arches', () => {
  const o = { s: 2, y: .5, w: 1, h: 2, head: 'pointed' }, hole = openingOutline(o), arches = [{ s: 2, y: 2.5 - .87, r: .5, rise: .87, width: .4 }], size = Math.abs(hole.reduce((a, p, i) => { const q = hole[(i + 1) % hole.length]; return a + (p[0] * q[1] - q[0] * p[1]) / 2 }, 0)), sum = v => { let a = 0; for (let i = 0; i < v.length; i += 3) a += v[i + 1].clone().sub(v[i]).cross(v[i + 2].clone().sub(v[i])).z / 2; return a }
  for (const finish of ['ashlar', 'diamondAshlar', 'scoredAshlar']) {
    const plaster = make({ finish }); near(sum(points(plasterRelief({ frame: front, outline: rect(4, 4), holes: [hole], plaster, arches }).geometry)), 16 - size, 1e-3)
    const wall = createPlasterWall({ frame: front, outline: rect(4, 4), holes: [hole], plaster, arches, reveal: 0 }); assert.ok(wall.group.getObjectByName('plaster-arches'))
  }
  assert.throws(() => plasterRelief({ frame: front, outline: rect(4, 4), plaster: make({ finish: 'ashlar' }), arches: [{ s: 2, y: 2, r: .5, rise: .3 }] }), RangeError)
})
test('Lost render opens gaps near the camera and shows a wall set back round corners', () => {
  const camera = new PerspectiveCamera(), corners = [{ s: 4, normal: [1, 0, 0] }], look = z => { camera.position.set(2, 1.6, z); camera.updateMatrixWorld(); return camera }
  for (const [finish, depth] of [['smooth', .016], ['trowelThrown', .016], ['ashlar', .034]]) {
    const plaster = make({ finish, weathering: 'new' }), wall = createPlasterWall({ frame: front, outline: rect(4, 4), holes: [rect(1, 1).map(([s, y]) => [s + 1, y + 1])], plaster, corners }), core = wall.group.getObjectByName('plaster-core'), face = wall.group.getObjectByName('plaster-face')
    const v = points(core.geometry); near(Math.max(...v.map(p => p.x)), 4 - depth, 1e-6); near(Math.min(...v.map(p => p.x)), 0, 1e-6); assert.ok(v.every(p => Math.abs(p.z + depth) < 1e-6))
    const mark = core.geometry.attributes.plasterEdge; for (let i = 0; i < mark.count; i++) assert.equal(mark.getZ(i), 0)
    wall.update(look(3)); assert.equal(core.visible, false); const whole = face.material
    plaster.setAge({ loss: .4 }); wall.update(look(3)); assert.equal(core.visible, true); if (finish !== 'ashlar') assert.notEqual(face.material, whole)
    wall.update(look(40)); assert.equal(face.material, whole)
    wall.group.traverse(m => { if (m.isMesh) for (const k of ['plasterFace', 'plasterEdge']) assert.ok(m.geometry.attributes[k].array.every(Number.isFinite)) }); wall.dispose()
  }
})
test('Rough edges stay outside the wall', () => {
  const plaster = make({ finish: 'trowelThrown' }), mesh = plasterEdges(plaster, [{ path: [[0, 0, 0], [0, 1, 0]], a: [0, 0, 1], b: [1, 0, 0] }], { cell: .02 }), v = points(mesh.geometry); let out = 0
  for (const p of v) { assert.ok(p.toArray().every(Number.isFinite)); assert.ok(Math.max(p.x, p.z) > -.0013); out = Math.max(out, p.x, p.z) } assert.ok(out > .002 && out < .04)
})
test('A wall changes between near and far', () => {
  const wall = createPlasterWall({ frame: front, outline: rect(4, 3), holes: [hole], plaster: make({ finish: 'ashlar' }) }), camera = new PerspectiveCamera(), at = z => { camera.position.set(2, 1.6, z); camera.updateMatrixWorld(); wall.update(camera); return wall.group.children.filter(c => c.visible).map(c => c.name) }
  assert.deepEqual(at(3), ['near']); assert.deepEqual(at(40), ['far']); assert.ok(wall.triangles.near > wall.triangles.far * 5); wall.dispose()
})
test('Panels have a closed rim, real thickness and face outwards', () => {
  const plaster = make({ finish: 'smooth' }), area = v => { let a = 0; for (let i = 0; i < v.length; i += 3) a += v[i + 1].clone().sub(v[i]).cross(v[i + 2].clone().sub(v[i])).z / 2; return a }
  const open = v => { const seen = new Map(), key = p => p.toArray().map(x => Math.round(x * 1e5)).join(); for (let i = 0; i < v.length; i += 3) for (let k = 0; k < 3; k++) { const a = key(v[i + k]), b = key(v[i + (k + 1) % 3]); if (a !== b) seen.set([a, b].sort().join('|'), (seen.get([a, b].sort().join('|')) ?? 0) + 1) } return [...seen].filter(([, n]) => n === 1).map(([k]) => k) }
  const flat = points(createPlasterPanel({ frame: front, outline: rect(2, 1), holes: [rect(.5, .5).map(([s, y]) => [s + .5, y + .25])], plaster, thickness: .02, foot: .004 }).geometry); near(area(flat), 1.75, 1e-6); near(Math.max(...flat.map(p => p.z)), .02); near(Math.min(...flat.map(p => p.z)), -.004)
  // Only the foot of the rim is open.
  for (const e of open(flat)) for (const p of e.split('|')) near(Number(p.split(',')[2]), -400)
  const full = points(createPlasterPanel({ frame: front, outline: rect(1, 1), plaster, thickness: .02, swell: .01 }).geometry); near(area(full), 1, 1e-6); near(Math.max(...full.map(p => p.z)), .03, 1e-4)
  const band = openingBand(hole, .1), ring = points(createPlasterPanel({ frame: front, outline: band, plaster }).geometry); near(area(ring), 2 * .1 * 1.6 + .1 * 1.1, 1e-6); assert.ok(ring.every(p => p.y > 1 - 1e-6 && !(p.x > 1.251 && p.x < 2.149 && p.y < 2.599)))
  const loose = o => points(createPlasterPanel({ frame: front, outline: rect(1, 1), plaster: make({ finish: 'trowelThrown' }), waver: .006, ...o }).geometry); assert.ok(loose({}).every(p => p.toArray().every(Number.isFinite))); assert.deepEqual(loose({ seed: 2 }), loose({ seed: 2 })); assert.notDeepEqual(loose({ seed: 2 }), loose({ seed: 3 })); assert.throws(() => loose({ thickness: 0 }), RangeError); assert.throws(() => openingBand(hole, 0), RangeError)
})
test('Bent walls unroll without stretch', () => {
  const g = wallUVs(new CylinderGeometry(1.5, 1.5, 3, 32, 4, true)), p = g.attributes.position, uv = g.attributes.uv, a = new Vector3(), b = new Vector3()
  for (let i = 0; i < p.count; i += 3) for (let k = 0; k < 3; k++) { const m = i + k, n = i + (k + 1) % 3; near(a.fromBufferAttribute(p, m).distanceTo(b.fromBufferAttribute(p, n)), Math.hypot(uv.getX(m) - uv.getX(n), uv.getY(m) - uv.getY(n)), 1e-4); near(uv.getY(m), a.y, 1e-4) }
})
test('Streaks need one draw call', () => {
  const s = createSillStreaks([{ frame: front, s: 1, y: 1, w: 1 }, { frame: front, s: 3, y: 1, w: 1 }]); assert.equal(s.mesh.count, 2); assert.throws(() => createSillStreaks([], { strength: 3 }), RangeError)
})
test('Bad input is refused', () => {
  assert.throws(() => make({ finish: 'stucco' }), RangeError); assert.throws(() => make({ detail: 'finest' }), RangeError); assert.throws(() => make({ weathering: 'old' }), RangeError); assert.throws(() => make({ seed: .5 }), TypeError); assert.throws(() => make({ masonry: 'mud' }), RangeError); assert.throws(() => make({ finish: 'ashlar', ashlar: { course: .01 } }), RangeError)
  assert.throws(() => plasterRelief({ frame: front, outline: rect(1, 1), plaster: make() }), RangeError); assert.throws(() => plasterTile('mud'), Error); assert.throws(() => pickPlasters({ year: 'old' }), TypeError); assert.ok(Object.keys(plasterDetail).length === 4)
})
