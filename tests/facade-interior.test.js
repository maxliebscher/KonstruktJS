import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import * as F from 'konstruktjs/facade'

const axis = () => new F.Frame([0, 0], [12, 0]), wall = () => new F.Frame([0, 0], [6, 0])
const room = { from: 0, to: 12, span: 9, spring: 5, rise: 2.6 }
const bodies = m => [m, ...[...m.shared.values()].map(s => s.mesh)]
function sound(m, limit) {
  assert.ok(m.triangles > 0 && m.triangles < limit, 'triangles: ' + m.triangles)
  for (const { position, normal, uv } of bodies(m).flatMap(b => [...b.zones.values()])) {
    assert.ok([...position, ...normal, ...uv].every(Number.isFinite))
    for (let i = 0; i < normal.length; i += 3) assert.ok(Math.abs(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) - 1) < 1e-3)
  }
}
const points = m => [...m.zones.values()].flatMap(({ position: p }) => Array.from({ length: p.length / 3 }, (_, i) => new Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2])))

test('A vault keeps span, springing and crown and looks into the room', () => {
  const m = new F.FacadeMesh(), shape = F.vault(m, axis(), room), p = points(m); sound(m, 20000)
  assert.ok(Math.abs(Math.max(...p.map(v => v.y)) - 7.6) < 1e-6); assert.ok(p.every(v => v.y > 5 - 1e-6 && Math.abs(v.z) < 4.5 + 1e-6 && v.x > -1e-6 && v.x < 12 + 1e-6))
  assert.ok(shape.point(6, 0).distanceTo(new Vector3(6, 7.6, 0)) < 1e-6); for (const k of [-1, 1]) { const q = shape.point(6, k * shape.reach); assert.ok(Math.abs(q.y - 5) < .02 && Math.abs(Math.abs(q.z) - 4.5) < .02) }
  assert.ok(shape.point(6, 0, .3).y < 7.31)
  const { normal, position } = m.zones.get('stucco'); let down = 0, up = 0; for (let i = 0; i < normal.length; i += 3) if (position[i + 1] > 6.5) normal[i + 1] < 0 ? down++ : up++
  assert.ok(down > 0 && up === 0, 'faces that look away from the room: ' + up)
})
test('Lunettes stay inside the vault and open it at the wall', () => {
  const m = new F.FacadeMesh(); F.vault(m, axis(), { ...room, bays: [{ s: 6, w: 3, rise: 1.8 }] }); sound(m, 40000)
  const p = points(m), atWall = p.filter(v => Math.abs(v.x - 6) < 1e-6 && Math.abs(v.z) > 4.499)
  assert.ok(atWall.length > 0 && atWall.every(v => Math.abs(v.y - 6.8) < 1e-6), 'crown of the lunette on the wall')
  assert.equal(p.filter(v => Math.abs(v.x - 6) < .8 && v.y < 6).length, 0); assert.ok(p.every(v => v.y < 7.6 + 1e-6 && Math.abs(v.z) < 4.5 + 1e-6))
})
test('Everything fixed to the vault hangs below it', () => {
  const m = new F.FacadeMesh(), shape = F.vault(new F.FacadeMesh(), axis(), room); F.coffered(m, shape, 6, 1.1); F.vaultOval(m, shape, 3, 0, 1.5, 1.1); F.vaultStrip(m, shape, -2, 2, [[8.9, 0], [8.9, .06], [9.1, .06], [9.1, 0]], 'gilt')
  sound(m, 80000); assert.ok(points(m).every(v => v.y < 7.61))
})
test('Panelling, cloth and lamps are finite and keep their field', () => {
  const m = new F.FacadeMesh(); F.panelling(m, wall(), 0, 6, 0, 2, { cols: 5 }); assert.ok(points(m).every(v => v.x > -.2 && v.x < 6.2 && v.y > -1e-6 && v.y < 2.2)); sound(m, 5000)
  const c = new F.FacadeMesh(); F.curtain(c, wall(), 1, 5, 0, { head: s => 3 - (s - 3) ** 2 / 8 }); F.swag(c, wall(), [1, 3], [5, 3]); sound(c, 20000); assert.ok(points(c).every(v => v.y < 3.6))
  const l = new F.FacadeMesh(); F.chandelier(l, new Vector3(0, 3, 0), { rod: 2 }); F.shadeLamp(l, new Vector3(2, 2, 0)); sound(l, 60000); assert.ok(points(l).some(v => v.y > 7.5 || v.y > 5))
})
