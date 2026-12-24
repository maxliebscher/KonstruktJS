import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { Stonework, boundaryWall, brokenCrown, curtainWall, drumCluster, earthwork, offset, planeMap, polygonTower, ring, rubbleHeap } from '../src/castle/index.js'

const flat = () => 0, square = [[-4, -4], [4, -4], [4, 4], [-4, 4]]
const finish = new Proxy({}, { get: () => new MeshBasicMaterial({ side: DoubleSide }) })
const hits = (group, from, to) => { group.updateMatrixWorld(true); return new Raycaster(new Vector3(...from), new Vector3(...to).normalize()).intersectObject(group, true) }
const sound = s => { for (const [name, g] of s.geometries()) for (const key of ['position', 'normal', 'uv', 'wear']) assert.ok(g.attributes[key].array.every(Number.isFinite), `${name}.${key}`) }

test('a clockwise outline faces outwards and offset moves it inwards', () => {
  assert.deepEqual(planeMap([-4, -4], [4, -4]).normal().map(v => v + 0), [0, 0, -1])
  const inner = offset(square, -1); assert.ok(inner.every(p => Math.abs(Math.abs(p[0]) - 3) < 1e-9 && Math.abs(Math.abs(p[1]) - 3) < 1e-9))
})
test('a tower stands from base to parapet and its wall has no hole', () => {
  const s = new Stonework(); polygonTower(s, { outline: square, base: -1, foot: 0, ground: flat, top: 12 }); sound(s)
  const g = s.toGroup(finish), box = new Box3().setFromObject(g)
  assert.ok(box.min.y >= -1.01 && box.max.y >= 12 && box.max.y < 12.6)
  for (let y = 2; y < 9; y += .7) for (let x = -3.5; x <= 3.5; x += .5) { const h = hits(g, [x, y, 20], [0, 0, -1])[0]; assert.ok(h && Math.abs(h.point.z - 4) < .6, `${x}, ${y}`) }
})
test('the slope above a plinth faces up and outwards', () => {
  const s = new Stonework(); polygonTower(s, { outline: square, base: -1, foot: 0, ground: flat, top: 12, quoin: false })
  const front = s.toGroup(new Proxy({}, { get: () => new MeshBasicMaterial() })), h = hits(front, [0, 9, 4.2], [0, -1, 0])[0]
  assert.ok(h && h.point.y > 1.5 && h.point.y < 2.2 && h.face.normal.y > 0)
})
test('an opening is a real recess', () => {
  const s = new Stonework(), m = planeMap([0, 0], [6, 0]); s.panel('stone', m, 0, 6, 0, 5, { openings: [{ u: 3, v: 1, w: 1, h: 2, head: 'round', depth: .5, back: 'void', trim: false }] })
  const g = s.toGroup(finish), hit = x => hits(g, [x, 2, -9], [0, 0, 1])[0]
  assert.ok(Math.abs(hit(1).point.z) < .01); assert.ok(Math.abs(hit(3).point.z - .36) < .01)
})
test('a cut leaves nothing above the broken edge and closes the crown', () => {
  const cut = x => 5 + Math.sin(x), s = new Stonework(); s.cut = cut; s.inside = 0
  polygonTower(s, { outline: square, base: -1, foot: 0, ground: flat, top: 12 }); sound(s)
  const g = s.toGroup(finish)
  g.traverse(o => { const p = o.geometry?.attributes.position; if (p) for (let i = 0; i < p.count; i++) assert.ok(p.getY(i) <= cut(p.getX(i)) + .12) })
  for (let x = -3.5; x < 3.6; x += .5) assert.ok(hits(g, [x, 30, 3], [0, -1, 0])[0].point.y > 3, `crown at ${x}`)
})
test('drums, walls, banks and rubble follow the ground', () => {
  const slope = (x, z) => x * .1, s = new Stonework()
  drumCluster(s, { drums: [{ c: [0, 0], r: 5, top: 14 }, { c: [7, 2], r: 4, top: 12 }], base: -3, foot: 0, ground: slope })
  curtainWall(s, { line: [[12, 0], [30, 0]], t: 2, top: 9, base: -2, inner: 0, ground: slope })
  boundaryWall(s, { line: [[0, 20], [30, 20]], ground: slope, height: 3 }); earthwork(s, { line: [[0, 30], [30, 30]], ground: slope, height: 2 })
  rubbleHeap(s, { c: [20, 40], ground: slope, r: 4, h: 2 }); sound(s)
  const g = s.toGroup(finish), top = (x, z) => hits(g, [x, 40, z], [0, -1, 0])[0].point.y
  assert.ok(Math.abs(top(15, 30) - 3.5) < .3); assert.ok(top(20, 40) > 3 && top(20, 40) < 5); assert.ok(top(28, 20) - top(3, 20) > 1.5)
})
test('a missing material is named', () => { const s = new Stonework(); s.cap('gold', ring([0, 0], 2), 1); assert.throws(() => s.toGroup({}), /gold/) })
test('stones on a steep broken crown keep their size', () => {
  const s = new Stonework(); brokenCrown(s, [[0, 0], [12, 0]], { t: 2, cut: (x, z) => 4 + 3 * Math.sin(x) - z, closed: false, innerFace: false })
  for (const [, g] of s.geometries()) {
    const p = g.attributes.position, uv = g.attributes.uv, n = g.index ? g.index.count : p.count, at = i => g.index ? g.index.getX(i) : i
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => at(i + k)), v = k => new Vector3().fromBufferAttribute(p, k), area = v(b).sub(v(a)).cross(v(c).sub(v(a))).length()
      if (area < 1e-3) continue
      const flatArea = Math.abs((uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) - (uv.getX(c) - uv.getX(a)) * (uv.getY(b) - uv.getY(a)))
      assert.ok(flatArea / area > .7 && flatArea / area < 1.01, `${flatArea / area}`)
    }
  }
})
test('an open broken wall is closed at both ends', () => {
  const s = new Stonework(); brokenCrown(s, [[0, 0], [6, 0]], { t: 2, cut: () => 3, closed: false, bottom: 0 }); const g = s.toGroup(finish)
  for (const [x, d] of [[-5, 1], [11, -1]]) { const h = hits(g, [x, 1.5, 1], [d, 0, 0])[0]; assert.ok(h && Math.abs(h.point.x - (d > 0 ? 0 : 6)) < .01) }
})
