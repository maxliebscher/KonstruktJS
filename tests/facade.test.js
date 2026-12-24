import test from 'node:test'
import assert from 'node:assert/strict'
import { InstancedMesh, MeshBasicMaterial, Vector3 } from 'three'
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
