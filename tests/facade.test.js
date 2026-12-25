import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, DoubleSide, InstancedMesh, Matrix4, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import * as F from 'konstruktjs/facade'

const zones = ['brick', 'rubbed', 'stone', 'plinth', 'slate', 'metal', 'wood', 'sash', 'glass', 'room', 'curtain', 'iron', 'gilt']
const plain = Object.fromEntries(zones.map(z => [z, new MeshBasicMaterial()]))
const front = () => new F.Frame([0, 0], [6, 0])
/** Signed volume; positive when a closed body faces outwards. */
function volume(mesh) {
  let sum = 0
  for (const { position: p } of mesh.zones.values()) for (let i = 0; i < p.length; i += 9) {
    const a = new Vector3(...p.slice(i, i + 3)), b = new Vector3(...p.slice(i + 3, i + 6)), c = new Vector3(...p.slice(i + 6, i + 9))
    sum += a.dot(b.cross(c)) / 6
  }
  return sum
}
function sound(mesh, limit = Infinity) {
  assert.ok(mesh.triangles > 0 && mesh.triangles < limit, 'triangles: ' + mesh.triangles)
  for (const { position, normal, uv } of [mesh, ...[...mesh.shared.values()].map(s => s.mesh)].flatMap(m => [...m.zones.values()])) {
    assert.ok([...position, ...normal, ...uv].every(Number.isFinite)); assert.equal(position.length % 9, 0); assert.equal(uv.length / 2, position.length / 3)
    for (let i = 0; i < normal.length; i += 3) assert.ok(Math.abs(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) - 1) < 1e-3)
  }
}

test('A frame maps left, up and out for a front in any direction', () => {
  assert.deepEqual(front().at(2, 3, 1).toArray(), [2, 3, 1])
  const west = new F.Frame([0, -5], [0, 0])
  assert.ok(west.at(1, 2, .5).distanceTo(new Vector3(-.5, 2, -4)) < 1e-12)
  assert.ok(new Vector3(1, 2, .5).applyMatrix4(west.matrix(0, 0)).distanceTo(west.at(1, 2, .5)) < 1e-12)
  assert.ok(west.out(1).at(0, 0).distanceTo(west.at(0, 0, 1)) < 1e-12)
  assert.throws(() => new F.Frame([1, 1], [1, 1]), RangeError)
})
test('Boxes and slabs are closed and face outwards', () => {
  const box = new F.FacadeMesh(); box.box(front(), 0, 2, 0, 3, -.5, .5, 'stone')
  assert.ok(Math.abs(volume(box) - 6) < 1e-9)
  const ball = new F.FacadeMesh(); F.sphere(ball, new Vector3(3, 2, 1), 1, 'stone', 48)
  assert.ok(volume(ball) > 4 && volume(ball) < 4.19)
})
test('Openings leave real holes with reveals', () => {
  const o = { s: 3, y: 1, w: 1.5, h: 2.5, head: 'round' }, m = new F.FacadeMesh()
  m.face(front(), [[0, 0], [6, 0], [6, 5], [0, 5]], 'brick', { holes: [F.openingOutline(o)], reveal: .3, revealZone: 'stone' })
  const p = m.zones.get('brick').position; let area = 0
  for (let i = 0; i < p.length; i += 9) area += new Vector3(p[i + 3] - p[i], p[i + 4] - p[i + 1], 0).cross(new Vector3(p[i + 6] - p[i], p[i + 7] - p[i + 1], 0)).length() / 2
  assert.ok(Math.abs(area - (30 - 1.5 * 1.75 - Math.PI * .75 ** 2 / 2)) < .03, String(area))
  assert.ok(m.zones.has('stone')); sound(m)
})
test('Every ornament builds sound geometry on a slanted front', () => {
  const f = new F.Frame([1, 2], [5, 5]), o = { s: 2, y: 1, w: 1.2, h: 2, head: 'segment' }, p = f.at(1, 0, .4)
  const half = [[2, 0], ...F.arc(1.4, .9, .6, -.7, 1.8, 10), [.8, 2], [.8, 2.6], [0, 2.6]]
  const parts = {
    surround: m => F.surround(m, f, o, { ears: .1, sill: true }), ledge: m => F.ledge(m, f, 0, 3, 1, F.profiles.cornice()), dentils: m => F.dentils(m, f, 0, 3, 1, { console: true }), quoins: m => F.quoins(m, f, 0, 0, 5),
    balustrade: m => F.balustrade(m, f, 0, 3, 1), pier: m => F.pier(m, f, 1, 0), obelisk: m => F.obelisk(m, f, 1, 0), ballFinial: m => F.ballFinial(m, f, 1, 0), finial: m => F.finial(m, f, 1, 0), spike: m => F.spike(m, p), volute: m => F.volute(m, f, { cx: 1, cy: 1, r: .5, dir: -1 }),
    ring: m => F.ring(m, f, 1, 1, .5), shell: m => F.shell(m, f, 1, 1, .6), triangle: m => F.pediment(m, f, 1, 1, 2, .8), round: m => F.pediment(m, f, 1, 1, 2, .8, { type: 'round', open: .4 }),
    tuscan: m => F.column(m, p), ionic: m => F.column(m, p, { order: 'ionic' }), corinthian: m => F.column(m, p, { order: 'corinthian' }), cartouche: m => F.cartouche(m, f, 1, 1, 1, 1.4), head: m => F.headMedallion(m, f, 1, 1, .5),
    gable: m => F.scrolledGable(m, f, { s: 2, half, holes: [F.openingOutline({ s: 2, y: .4, w: .6, h: 1 })] }), window: m => F.windowLights(m, f, o, { cols: 2, rows: [.6], uprights: 1 }), dormer: m => F.hoodedDormer(m, f, 1, 1), chimney: m => F.chimney(m, p)
  }
  for (const [name, build] of Object.entries(parts)) { const m = new F.FacadeMesh(); build(m); try { sound(m, 6000) } catch (e) { e.message = name + ': ' + e.message; throw e } }
})
test('A gable is symmetrical about its axis', () => {
  const m = new F.FacadeMesh(); F.scrolledGable(m, front(), { s: 3, half: [[2, 0], [1.2, 1], [1.2, 2], [0, 2]] })
  const x = [...m.zones.values()].flatMap(z => z.position.filter((_, i) => i % 3 === 0))
  assert.ok(Math.abs(Math.min(...x) + Math.max(...x) - 6) < 1e-9)
})
test('Repeated parts become instances and scale keeps places and texture metres', () => {
  const m = new F.FacadeMesh(); F.balustrade(m, front(), 0, 6, 0)
  const group = m.toGroup(plain, { scale: 2 }), parts = []
  group.traverse(o => o instanceof InstancedMesh && parts.push(o))
  assert.equal(parts.length, 1); assert.ok(parts[0].count > 15)
  assert.throws(() => m.toGroup({}), /No material for zone/)
  const box = new F.FacadeMesh(); box.box(front(), 0, 1, 0, 1, 0, 1, 'stone')
  const [one, two] = [1, 2].map(scale => box.toGroup(plain, { scale }).children[0].geometry.attributes)
  for (const k of ['position', 'uv']) assert.deepEqual([...two[k].array], [...one[k].array].map(x => 2 * x))
})
test('A finial and a chimney reach their stated height', () => {
  const top = m => Math.max(...[...m.zones.values()].flatMap(z => z.position.filter((_, i) => i % 3 === 1)))
  const a = new F.FacadeMesh(), b = new F.FacadeMesh()
  F.finial(a, front(), 1, 2, { height: 3 }); F.chimney(b, new Vector3(0, 1, 0), { width: 2, height: 4 })
  assert.ok(Math.abs(top(a) - 5) < .03); assert.ok(Math.abs(top(b) - 5) < 1e-9)
})
test('Finishes cover every zone, repeat in metres and are deterministic', () => {
  const a = F.createFacadeFinishes({ size: 64 }), b = F.createFacadeFinishes({ size: 64 })
  assert.deepEqual(Object.keys(a.materials).sort(), [...zones].sort())
  assert.deepEqual(a.materials.brick.map.image.data, b.materials.brick.map.image.data)
  assert.ok(Math.abs(a.materials.brick.map.repeat.x - 1 / 2.08) < 1e-9); a.dispose(); b.dispose()
})
test('Variation flattens the difference between single bricks', () => {
  const spread = variation => { const f = F.createFacadeFinishes({ size: 128, variation }), d = f.materials.brick.map.image.data; f.dispose(); let a = 0, q = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) { a += d[i]; q += d[i] ** 2 } return q / n - (a / n) ** 2 }
  assert.ok(spread(0) < spread(1))
})
test('A curved front keeps its ends, its sag and the order of left, up and out', () => {
  for (const sag of [1.1, -1.1]) {
    const f = new F.ArcFrame([-3, 1], [3, 1], sag, { y: 2 }), L = f.length
    assert.ok(f.at(0, 0).distanceTo(new Vector3(-3, 2, 1)) < 1e-9); assert.ok(f.at(L, 0).distanceTo(new Vector3(3, 2, 1)) < 1e-9)
    assert.ok(f.at(L / 2, 0).distanceTo(new Vector3(0, 2, 1 - sag)) < 1e-9); assert.ok(L > 6)
    for (const s of [0, 1.3, L]) {
      assert.ok(new Vector3(0, 1, .4).applyMatrix4(f.matrix(s, 0)).distanceTo(f.at(s, 1, .4)) < 1e-9)
      assert.ok(f.out(.5).at(s, 0).distanceTo(f.at(s, 0, .5)) < 1e-9)
    }
    assert.ok(f.at(L / 2, 0, 1).z > f.at(L / 2, 0).z)
  }
  for (const sag of [0, 4]) assert.throws(() => new F.ArcFrame([-3, 0], [3, 0], sag), RangeError)
})
test('A curved face keeps area and holes, a curved box is closed', () => {
  const f = new F.ArcFrame([-3, 0], [3, 0], 1, { step: .1 }), m = new F.FacadeMesh(), L = f.length
  const o = { s: L / 2, y: 1, w: 2, h: 3, head: 'round' }
  m.face(f, [[0, 0], [L, 0], [L, 5], [0, 5]], 'stone', { holes: [F.openingOutline({ ...o, n: 40 })] }); sound(m)
  const p = m.zones.get('stone').position; let area = 0
  for (let i = 0; i < p.length; i += 9) { const [a, b, c] = [0, 3, 6].map(k => new Vector3(...p.slice(i + k, i + k + 3))); area += b.sub(a).cross(c.sub(a)).length() / 2 }
  assert.ok(Math.abs(area - (5 * L - 4 - Math.PI / 2)) < .02, String(area))
  const box = new F.FacadeMesh(); box.box(f, 1, 4, 0, 2, -.2, .3, 'stone')
  const edges = new Map(), key = (q, i) => [0, 1, 2].map(k => Math.round(q[i + k] * 1e5)).join()
  for (const { position: q } of box.zones.values()) for (let i = 0; i < q.length; i += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) {
    const k = [key(q, i + a), key(q, i + b)], back = k.toReversed().join('|')
    if (edges.get(back)) edges.set(back, edges.get(back) - 1); else edges.set(k.join('|'), (edges.get(k.join('|')) ?? 0) + 1)
  }
  assert.equal([...edges.values()].reduce((a, b) => a + b, 0), 0); assert.ok(volume(box) > 0)
})
test('Ornament follows a curved front', () => {
  const f = new F.ArcFrame([-3, 0], [3, 0], 1), L = f.length, m = new F.FacadeMesh()
  F.ledge(m, f, 0, L, 1, F.profiles.cornice()); F.surround(m, f, { s: L / 2, y: 0, w: 2, h: 3, head: 'round' }); F.windowLights(m, f, { s: L / 2, y: 0, w: 2, h: 3 }, { cols: 2 }); F.obelisk(m, f, 1, 0); sound(m)
  const s = new F.FacadeMesh(); F.ledge(s, f, 0, L, 1, F.profiles.cornice()); assert.ok([...s.zones.values()][0].position.length / 9 > 100)
})
test('Ashlar checks its sizes and shares', () => {
  const a = F.createAshlar({ stones: [{ color: '#ff0000', share: .2 }] }); assert.equal(a.defines.ASHLAR_STONES, 2); a.dispose()
  assert.throws(() => F.createAshlar({ stones: [{ color: 0, share: .7 }, { color: 0, share: .5 }] }), RangeError)
  assert.throws(() => F.createAshlar({ course: 0 }), RangeError)
})

test('noise fields repeat after one tile, also for negative places, and keep their values', () => {
  const n = F.noiseField(5); for (const k of [1, 2, 7, 61, 90]) for (const [x, y] of [[.13, .77], [.999, .001], [.5, .5]]) assert.ok(Math.abs(n(x, y, k) - n(x - 3, y - 2, k)) < 1e-9)
  let s = 0; for (let i = 0; i < 4000; i++) for (const k of [1, 2, 7, 16, 61, 64, 90]) s += n(i * .0137 - 20, i * .0071 - 9, k) * (i % 7 + 1); assert.ok(Math.abs(s - 60387.852847928) < 1e-6)
})

test('a tile painted in steps equals one painted at once', () => {
  const n = F.noiseField(3), paint = (u, v) => { const f = n(u, v, 9); return [f * 255, f * 200, f * 90, f * .01, f] }, whole = F.tileMaps(48, 2, 1, paint), steps = F.tileSteps(48, 2, 1, paint, 10); let pauses = 0, r = steps.next(); while (!r.done) { pauses++; r = steps.next() }
  assert.equal(pauses, 8); for (const k of ['map', 'normalMap', 'roughnessMap']) assert.deepEqual(r.value[k].image.data, whole[k].image.data); assert.equal(r.value.roughness, whole.roughness)
  assert.throws(() => F.tileSteps(8, 1, 1, paint, 0).next(), RangeError)
})

test('Carved ornament stays in its field and draws from one shared leaf', () => {
  const inside = (m, x0, x1, y0, y1, z) => { const b = new Box3().setFromObject(m.toGroup(plain)); assert.ok(b.min.x > x0 && b.max.x < x1 && b.min.y > y0 && b.max.y < y1 && b.min.z > -.15 && b.max.z < z, JSON.stringify(b)) }
  const make = build => { const m = new F.FacadeMesh(); build(m, front()); sound(m, 120000); return m }
  inside(make((m, f) => F.rinceau(m, f, 1, 5, 1, 1.6)), .9, 5.1, .93, 1.67, .2)
  inside(make((m, f) => F.wreath(m, f, 3, 3, .6)), 2.3, 3.7, 2.3, 3.7, .2)
  inside(make((m, f) => F.achievement(m, f, 3, 3, 2, 2.4)), 1.8, 4.2, 1.6, 4.4, .4)
  inside(make((m, f) => F.lobedShell(m, f, 3, 1, .5)), 2.4, 3.6, .9, 1.6, .25)
  inside(make((m, f) => F.scales(m, f, 1, 3, 1, 2)), .9, 3.1, .9, 2.1, .15)
  inside(make((m, f) => F.spandrelLeaves(m, f, 3, 1, 1, 1.4, 4.6, 2.3)), 1.3, 4.7, .9, 2.4, .25)
  const row = make((m, f) => F.rinceau(m, f, 1, 5, 1, 1.6)); assert.equal(row.shared.size, 1)
  assert.equal(new Set([...make((m, f) => F.vine(m, f, [[1, 1], [2, 1.5], [3, 1]], { scroll: 0 })).shared.keys()]).size, 1)
})
test('A strapwork panel scales with its size and keeps its ring open', () => {
  const size = k => { const m = new F.FacadeMesh(); F.strapFrame(m, front(), 3, 3, 1.8 * k, 1.8 * k); sound(m, 30000); return new Box3().setFromObject(m.toGroup(plain)).getSize(new Vector3()) }
  assert.ok(Math.abs(size(.5).x / size(1).x - .5) < 1e-6)
  const open = o => { const m = new F.FacadeMesh(); F.strapFrame(m, front(), 3, 3, 1.4, 2, o); return new Raycaster(new Vector3(3, 3, 5), new Vector3(0, 0, -1)).intersectObject(m.toGroup(Object.fromEntries(zones.map(z => [z, new MeshBasicMaterial({ side: DoubleSide })])))).length }
  assert.equal(open({ oval: true }), 0); assert.ok(open({ oval: true, field: 'stone' }) > 0)
  assert.throws(() => F.strapFrame(new F.FacadeMesh(), front(), 3, 3, 0, 1), RangeError)
})

test('Parts repeated inside a repeated part are kept', () => {
  const m = new F.FacadeMesh(), f = front(), stud = q => q.box(f, 0, .1, 0, .1, 0, .1, 'stone')
  for (const x of [0, 3]) m.repeat('row', part => { for (const s of [0, 1]) part.repeat('stud', stud, f.matrix(s, 0)) }, f.matrix(x, 0))
  const one = new F.FacadeMesh(); stud(one); assert.equal(m.triangles, 4 * one.triangles); assert.equal(m.shared.get('row').mesh.shared.size, 0); sound(m)
  assert.ok(Math.abs(volume(m.bake()) - 4 * volume(one)) < 1e-9); assert.equal(m.shared.size, 0)
  const mirrored = new F.FacadeMesh(); mirrored.repeat('stud', stud, new Matrix4().makeScale(-1, 1, 1)); assert.ok(Math.abs(volume(mirrored.bake()) - volume(one)) < 1e-9)
})
test('An open triangular pediment keeps both rakes up to its gap', () => {
  const f = front(), closed = new F.FacadeMesh(), open = new F.FacadeMesh(); F.pediment(closed, f, 3, 0, 2, .8); F.pediment(open, f, 3, 0, 2, .8, { open: .4 }); sound(open)
  const crown = (mesh, a, b) => { let y = -1; for (const z of mesh.zones.values()) for (let i = 0; i < z.position.length; i += 3) if (z.position[i] > a && z.position[i] < b && z.position[i + 2] > .2) y = Math.max(y, z.position[i + 1]); return y }
  assert.ok(crown(open, 3.15, 3.25) > .6 && crown(open, 2.75, 2.85) > .6); assert.ok(crown(open, 2.9, 3.1) < crown(closed, 2.9, 3.1) - .3)
})
