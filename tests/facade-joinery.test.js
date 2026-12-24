import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshBasicMaterial, Vector3 } from 'three'
import * as F from 'konstruktjs/facade'

const front = () => new F.Frame([1, 2], [7, 6]), window = { s: 3, y: 1, w: 1, h: 1.4 }
const parts = m => [m, ...[...m.shared.values()].map(p => p.mesh)].flatMap(p => [...p.zones])
function volume(m, zone) {
  let sum = 0
  for (const [name, { position: p }] of parts(m)) if (name === zone) for (let i = 0; i < p.length; i += 9) sum += new Vector3(...p.slice(i, i + 3)).dot(new Vector3(...p.slice(i + 3, i + 6)).cross(new Vector3(...p.slice(i + 6, i + 9)))) / 6
  return sum
}
/** Every normal must agree with the winding of its triangle. */
function sound(m, limit) {
  assert.ok(m.triangles > 0 && m.triangles < limit, 'triangles: ' + m.triangles)
  for (const [zone, { position: p, normal: n }] of parts(m)) for (let i = 0; i < p.length; i += 9) {
    const a = new Vector3(...p.slice(i, i + 3)), c = new Vector3(...p.slice(i + 3, i + 6)).sub(a).cross(new Vector3(...p.slice(i + 6, i + 9)).sub(a)).normalize()
    assert.ok(c.dot(new Vector3(...n.slice(i, i + 3))) > .3, zone + ' ' + i)
  }
}
const extent = (m, frame, zone) => { const out = [Infinity, -Infinity, Infinity, -Infinity]; const p = m.zones.get(zone).position; for (let i = 0; i < p.length; i += 3) { const x = p[i] - frame.x, z = p[i + 2] - frame.z, s = x * frame.ux + z * frame.uz, d = -x * frame.uz + z * frame.ux; out[0] = Math.min(out[0], s); out[1] = Math.max(out[1], s); out[2] = Math.min(out[2], d); out[3] = Math.max(out[3], d) } return out }

test('Shutters close the opening, lie flat when open and turn about their hinges', () => {
  const f = front()
  for (const [open, reach, out] of [[0, [2.5, 3.5], .1], [180, [2, 4], .1], [90, [2.45, 3.55], .56]]) {
    const m = new F.FacadeMesh(); F.shutters(m, f, window, { open }); const [s0, s1, d0, d1] = extent(m, f, 'shutter')
    assert.ok(Math.abs(s0 - reach[0]) < .06 && Math.abs(s1 - reach[1]) < .06, open + ': ' + [s0, s1]); assert.ok(d1 <= out && d0 >= -.02, open + ': ' + [d0, d1])
  }
})
test('All leaves, windows and doors build sound geometry', () => {
  const f = front(), round = { ...window, head: 'round' }
  for (const style of ['boards', 'panel', 'louvre']) for (const pattern of [null, 'cross', 'chevron', 'bands']) { const m = new F.FacadeMesh(); F.shutters(m, f, window, { style, pattern, open: [30, 170] }); sound(m, 3000); assert.ok(volume(m, 'shutter') > .008); assert.equal(m.zones.has('stripe'), !!pattern) }
  for (const o of [window, round, { ...window, head: 'segment' }]) for (const open of [0, 60]) { const m = new F.FacadeMesh(); F.casement(m, f, o, { open, wings: 3, cols: 2 }); sound(m, 2000); assert.ok(volume(m, 'sash') > .005) }
  for (const o of [{ ...window, h: 2.2 }, { ...round, h: 2.4 }]) for (const leaves of [1, 2]) { const m = new F.FacadeMesh(); F.boardDoor(m, f, o, { leaves, open: 40, hinge: 'right' }); sound(m, 2500); assert.ok(volume(m, 'wood') > .04) }
})
test('A pier is closed, stands on the ground and carries its ball', () => {
  for (const o of [{}, { panel: false, ball: 0 }, { width: .5, height: 2, base: .3 }]) {
    const m = new F.FacadeMesh(), w = o.width ?? .8, h = o.height ?? 3.6; F.gatePier(m, front(), 3, .5, o); sound(m, 8000)
    const y = m.zones.get('stone').position.filter((_, i) => i % 3 === 1), top = Math.max(...y)
    assert.ok(Math.abs(Math.min(...y) - .5) < 1e-6); assert.ok(o.ball === 0 ? top < .5 + h + .1 : top > .5 + h + w * .8)
    assert.ok(volume(m, 'stone') > w * w * h * .9)
  }
})
test('An iron gate fills its opening, follows the crown and turns outwards', () => {
  const f = front(), heights = {}
  for (const crown of ['flat', 'swept', 'arched']) {
    const m = new F.FacadeMesh(); F.ironGate(m, f, 1, 4, 0, { crown }); sound(m, 60000); const [s0, s1, d0, d1] = extent(m, f, 'iron')
    assert.ok(Math.abs(s0 - 1) < .01 && Math.abs(s1 - 4) < .01 && d0 > -.05 && d1 < .05); heights[crown] = Math.max(...m.zones.get('iron').position.filter((_, i) => i % 3 === 1))
  }
  assert.ok(heights.arched > heights.flat + .2)
  const m = new F.FacadeMesh(); F.ironGate(m, f, 1, 4, 0, { open: [90, 0] }); assert.ok(extent(m, f, 'iron')[3] > 1.4)
  assert.ok(m.toGroup(Object.fromEntries([['iron', new MeshBasicMaterial()]])).children.some(c => c.isInstancedMesh))
})
test('Impossible joinery is refused', () => {
  const m = new F.FacadeMesh(), f = front()
  for (const bad of [() => F.shutters(m, f, window, { style: 'curtain' }), () => F.shutters(m, f, window, { pattern: 'dots' }), () => F.shutters(m, f, window, { leaves: 3 }), () => F.casement(m, f, window, { wings: 0 }), () => F.boardDoor(m, f, window, { leaves: 0 }), () => F.gatePier(m, f, 1, 0, { height: 1 }), () => F.ironGate(m, f, 1, 1.1, 0), () => F.ironGate(m, f, 1, 4, 0, { crown: 'spiky' })]) assert.throws(bad, RangeError)
})
