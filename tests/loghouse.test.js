import assert from 'node:assert/strict'
import test from 'node:test'
import { MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { FacadeMesh } from '../src/facade/index.js'
import { logHouse, logHouseZones } from '../src/loghouse/index.js'

const materials = Object.fromEntries(logHouseZones.map(z => [z, new MeshBasicMaterial({ name: z })]))
const build = o => { const m = new FacadeMesh(), out = logHouse(m, o), g = m.toGroup(materials); g.updateMatrixWorld(true); return { m, g, out } }
const hit = (g, from, dir) => new Raycaster(new Vector3(...from), new Vector3(...dir)).intersectObject(g, true)[0]
const openings = { front: [{ s: 1.4, y: 1.3, w: .7, h: .6 }], right: [{ s: 2, y: 0, w: .9, h: 1.9, door: true }] }

test('all numbers are finite and all faces look outwards', () => {
  for (const roof of ['hipped', 'gabled']) {
    const { m, g } = build({ roof, bell: true, openings }); for (const z of m.zones.values()) for (const k of ['position', 'normal', 'uv']) assert.ok(z[k].every(Number.isFinite))
    assert.ok(m.triangles > 2000 && m.triangles < 16000, m.triangles + ' triangles')
    for (const [from, dir] of [[[1, .9, 9], [0, 0, -1]], [[9, .9, 1.2], [-1, 0, 0]], [[-1, .9, -9], [0, 0, 1]], [[-9, .9, .5], [1, 0, 0]], [[.9, 9, .8], [0, -1, 0]]]) assert.ok(hit(g, from, dir), roof + ' is open at ' + from)
  }
})
test('openings lie where they were asked for, also on a turned house', () => {
  const { g } = build({ openings, turn: Math.PI / 2, position: [10, 2, 0] })
  assert.equal(hit(g, [30, 3.6, 2.5 - 1.4], [-1, 0, 0]).object.name, 'window'); assert.equal(hit(g, [10, 3, -30], [0, 0, 1]).object.name, 'board'); assert.equal(hit(g, [30, 2.6, -1], [-1, 0, 0]).object.name, 'log')
})
test('the roof closes over the walls and carries the bell', () => {
  const { g, out } = build({ width: 5, depth: 4, height: 2.7, bell: true }); assert.ok(Math.abs(out.top - 2.7) < .12 && out.ridge > out.top + 1 && out.bell.y > out.ridge)
  for (let x = -2.4; x <= 2.4; x += .4) for (let z = -1.9; z <= 1.9; z += .38) assert.ok(hit(g, [x, 12, z], [0, -1, 0]).point.y > out.top - .1, 'hole in the roof at ' + x + ' ' + z)
})
test('bad sizes are refused', () => {
  assert.throws(() => build({ roof: 'flat' }), RangeError); assert.throws(() => build({ width: 40 }), RangeError); assert.throws(() => build({ openings: { front: [{ s: .1, y: 1, w: 1, h: 1 }] } }), RangeError); assert.throws(() => build({ openings: { top: [] } }), RangeError)
})
