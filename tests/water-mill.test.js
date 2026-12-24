import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Matrix4, Vector3 } from 'three'
import { axisLimits, buildStructure, createAssemblyRig, createMotionRig, createWalkSurface, describePlacement } from 'konstruktjs'

const axis = [{ x: -4.6, z: 0 }, { x: 4.6, z: 0 }]
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, a + ' differs from ' + b)
const v = p => new Vector3().copy(p)
// A sloping bank, a bed 2.4 m lower and a slight fall along the river.
const heightAt = (x, z) => .02 * x - 2.4 * Math.min(1, Math.max(0, (z - .5) / 1.9))
const river = { heightAt, waterAt: -1.7 }
const build = (options, terrain = river, points = axis) => buildStructure('waterMill', points, options, terrain)
const variants = [{}, { roof: 'hipped' }, { walls: 'boarded' }, { roof: 'hipped', walls: 'boarded', detail: 'low' },
  { waterSide: 'left', width: 8, wheelRadius: 1.6, wheelWidth: 1.6, paddles: 17 }]
const mirrored = o => o.waterSide === 'left' ? { heightAt: (x, z) => heightAt(x, -z), waterAt: -1.7 } : river

function corners(mesh, part) {
  const { index, attributes: { position } } = mesh.geometry
  return Array.from({ length: part.triangleCount * 3 }, (_, i) =>
    new Vector3().fromBufferAttribute(position, index.array[part.triangleStart * 3 + i]).add(mesh.position))
}

test('piles reach the bed, the plinth reaches the bank and the floor clears both', () => {
  for (const options of variants) {
    const site = mirrored(options), m = build(options, site)
    try {
      const { waterMill: w, parts, footings } = m.plan
      assert.ok(w.piles.length >= 8)
      for (const pile of w.piles) {
        const part = parts.find(p => p.id === pile.id)
        near(pile.ground.y, site.heightAt(pile.ground.x, pile.ground.z))
        near(part.bounds.min.y, pile.ground.y - .6)
        near(part.bounds.max.y, w.underY)
      }
      assert.equal(footings.length, parts.filter(p => ['pile', 'pad-stone'].includes(p.role)).length)
      for (const stone of parts.filter(p => p.role === 'plinth-stone' && p.course === 0))
        assert.ok(stone.bounds.min.y < site.heightAt((stone.bounds.min.x + stone.bounds.max.x) / 2, 0) - .2)
      near(w.waterY, -1.7)
      assert.ok(w.underY > heightAt(4.6, 0))
      assert.equal(m.stats.batches, 4)
    } finally { m.dispose() }
  }
})

test('the sweep of the wheel stays clear of every fixed part and of the bed', () => {
  for (const options of variants) {
    const site = mirrored(options), m = build({ ...options, wheelAngle: 11 }, site)
    try {
      const { wheel } = m.plan.waterMill, own = new Set(wheel.partIds)
      const pivot = v(wheel.pivot), n = v(wheel.axis)
      const meshes = new Map(m.group.children.map(mesh => [mesh.name, mesh]))
      const moving = m.plan.parts.filter(p => ['wheel-paddle', 'wheel-start', 'wheel-felloe', 'wheel-arm'].includes(p.role))
      let reach = 0, side = 0
      for (const p of moving) for (const q of corners(meshes.get(p.material), p)) {
        const d = q.sub(pivot), t = d.dot(n)
        side = Math.max(side, Math.abs(t))
        reach = Math.max(reach, d.addScaledVector(n, -t).length())
      }
      near(reach, wheel.radius, 1e-4)
      near(side, wheel.width / 2, 1e-4)
      // The path runs along X here, so each box has exact cross sections.
      for (const p of m.plan.parts.filter(p => !own.has(p.id))) {
        const { min, max } = p.bounds
        const gap = Math.max(min.z - pivot.z, pivot.z - max.z)
        const x = Math.max(min.x - pivot.x, pivot.x - max.x, 0), y = Math.max(min.y - pivot.y, pivot.y - max.y, 0)
        assert.ok(gap > wheel.width / 2 + .1 || Math.hypot(x, y) > wheel.radius + .09, p.id + ' touches the wheel')
      }
      for (let a = 0; a < 360; a += 5) for (const t of [-1, 0, 1]) {
        const x = pivot.x + wheel.radius * Math.sin(a * Math.PI / 180), y = pivot.y - wheel.radius * Math.cos(a * Math.PI / 180)
        assert.ok(y > site.heightAt(x, pivot.z + t * wheel.width / 2) + .05)
      }
    } finally { m.dispose() }
  }
})

test('the motion rig turns the wheel with the current and matches a fresh build', () => {
  for (const waterSide of ['right', 'left']) for (const detail of ['full', 'low']) {
    const o = { waterSide, detail, wheelAngle: 20 }, site = mirrored(o)
    const m = build(o, site), target = build({ ...o, wheelAngle: 95 }, site), rig = createMotionRig(m)
    try {
      const [channel] = rig.channels
      assert.deepEqual([channel.id, channel.unit, channel.min, channel.max, channel.initial], ['wheel', 'deg', -360, 360, 20])
      rig.set({ wheel: 95 })
      rig.group.updateMatrixWorld(true)
      const node = rig.group.getObjectByName('wheel'), sources = new Map(target.group.children.map(c => [c.name, c]))
      const p = new Vector3(), q = new Vector3()
      for (const mesh of node.children) {
        const ids = new Set(channel.partIds), g = mesh.geometry
        const expected = target.plan.parts.filter(s => ids.has(s.id) && s.material === mesh.name)
          .flatMap(s => corners(sources.get(s.material), s))
        assert.equal(expected.length, g.index.count)
        for (const [i, e] of expected.entries()) {
          p.fromBufferAttribute(g.attributes.position, g.index.array[i]).applyMatrix4(mesh.matrixWorld)
          assert.ok(p.distanceTo(e) < 1e-5)
        }
      }
      assert.equal(rig.describe().waterMill.wheel.angle, 95)
      assert.equal(m.plan.waterMill.wheel.angle, 20)
      // The submerged rim moves from the first path point to the second.
      const { wheel } = m.plan.waterMill
      q.crossVectors(v(wheel.axis), new Vector3(0, -1, 0))
      assert.ok(q.x > .999)
      assert.throws(() => rig.set({ wheel: 361 }), /between/)
      rig.reset()
      assert.deepEqual(rig.describe(), describePlacement(m.plan))
    } finally { rig.dispose(); target.dispose(); m.dispose() }
  }
})

test('solids face outwards, builds repeat exactly and assembly returns to the start', () => {
  for (const options of variants) {
    const points = [{ x: 40, z: -12 }, { x: 47, z: -5.5 }]
    const m = build(options, () => 0, points), again = build(options, () => 0, points)
    const rig = createAssemblyRig(m, { progress: .4 })
    try {
      assert.deepEqual(again.plan, m.plan)
      for (const [i, mesh] of m.group.children.entries())
        assert.deepEqual(again.group.children[i].geometry.attributes.position.array, mesh.geometry.attributes.position.array)
      const meshes = new Map(m.group.children.map(mesh => [mesh.name, mesh])), normal = new Vector3()
      for (const part of m.plan.parts) {
        const mesh = meshes.get(part.material), c = corners(mesh, part)
        const base = c[0].clone()
        let volume = 0
        for (let i = 0; i < c.length; i += 3) {
          const [a, b, d] = [c[i], c[i + 1], c[i + 2]].map(p => p.clone().sub(base))
          const face = b.clone().sub(a).cross(d.clone().sub(a))
          assert.ok(face.length() > 1e-9, part.id + ' has a degenerate face')
          normal.fromBufferAttribute(mesh.geometry.attributes.normal, mesh.geometry.index.array[part.triangleStart * 3 + i])
          assert.ok(face.normalize().dot(normal) > .99, part.id + ' has a reversed face')
          volume += a.dot(b.cross(d))
          if (part.role === 'roof-tile') assert.ok(normal.y > -.9)
        }
        // Tiles and saddles leave out the faces that rest on the roof.
        if (!['roof-tile', 'ridge-cap', 'hip-cap'].includes(part.role)) assert.ok(volume > 0, part.id)
      }
      rig.setProgress(1)
      assert.equal(rig.placed, m.stats.members)
      rig.setProgress(0)
      assert.equal(rig.placed, 0)
    } finally { rig.dispose(); m.dispose(); again.dispose() }
  }
})

test('door, floor and steps form one route from the bank', () => {
  const m = build({})
  try {
    const { door, floorY } = m.plan.waterMill, walk = createWalkSurface(river)
    walk.add('mill', m.plan)
    near(walk.sample(0, 1, floorY).floorY, floorY)
    near(door.foot.y, heightAt(door.foot.x, door.foot.z))
    let y = heightAt(0, -2)
    for (let z = -2; z < -.1; z += .02) {
      const next = walk.sample(0, z, y).floorY
      assert.ok(next - y < .21)
      y = next
    }
    assert.ok(floorY - y < .21)
    assert.equal(door.direction.z, -1)
    const turned = new Matrix4().makeRotationY(Math.PI / 2).setPosition(5, 2, 1)
    const placed = describePlacement(m.plan, turned).waterMill
    near(placed.floorY, floorY + 2)
    near(v(placed.wheel.axis).dot(new Vector3(1, 0, 0)), 1)
    near(placed.piles[0].topY, m.plan.waterMill.underY + 2)
  } finally { m.dispose() }
})

test('flat ground, short and long banks stay buildable within a sensible budget', () => {
  assert.deepEqual(axisLimits('waterMill'), [4, 24])
  for (const length of [4, 24]) build({}, () => 0, [{ x: 0, z: 0 }, { x: length, z: 0 }]).dispose()
  const full = build({}), low = build({ detail: 'low' })
  assert.ok(full.stats.triangles < 15500, String(full.stats.triangles))
  assert.ok(low.stats.triangles < 9000, String(low.stats.triangles))
  assert.deepEqual(low.plan.waterMill.wheel, full.plan.waterMill.wheel)
  full.dispose(); low.dispose()
})

test('impossible mills fail with a clear reason', () => {
  const bad = (options, pattern, error = RangeError, terrain = river, points = axis) =>
    assert.throws(() => build(options, terrain, points), e => e instanceof error && pattern.test(e.message))
  bad({ width: 3 }, /width/)
  bad({ wheelRadius: 3 }, /wheelRadius/)
  bad({ paddles: 11.5 }, /whole number/)
  bad({ paddles: 30 }, /paddles/)
  bad({ roof: 'flat' }, /roof/)
  bad({ walls: 'glass' }, /walls/)
  bad({ waterSide: 'up' }, /waterSide/)
  bad({ clearance: 1 }, /clearance/)
  bad({ waterLevel: -2.3 }, /shallow/)
  bad({ wheelAngle: 400 }, /wheelAngle/)
  bad({ seed: -1 }, /seed/)
  bad({ height: '3' }, /height/, TypeError)
  bad({ wheelWidth: NaN }, /wheelWidth/, TypeError)
  bad({ roof: 'hipped', width: 9.5 }, /hipped/)
  bad({}, /24 m/, RangeError, river, [{ x: 0, z: 0 }, { x: 3, z: 0 }])
  bad({ wheelRadius: 2 }, /Lengthen/, RangeError, () => 0, [{ x: 0, z: 0 }, { x: 4, z: 0 }])
  bad({}, /two points/, RangeError, river, [...axis, { x: 6, z: 1 }])
  bad({}, /finite/, RangeError, () => NaN)
})

test('a mill keeps its shape at any elevation', () => {
  for (const options of variants) {
    const site = mirrored(options), size = lift => {
      const m = build(options, { heightAt: (x, z) => site.heightAt(x, z) + lift, waterAt: site.waterAt + lift }), out = new Box3().setFromObject(m.group)
      m.dispose()
      return [out.min.x, out.min.y - lift, out.min.z, out.max.x, out.max.y - lift, out.max.z]
    }
    const level = size(0)
    for (const lift of [-80, 80]) size(lift).forEach((n, i) => near(n, level[i], 1e-3))
  }
})
