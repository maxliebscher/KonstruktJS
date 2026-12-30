import test from 'node:test'
import assert from 'node:assert/strict'
import { axisLimits, buildStructure, createMotionRig, createWalkSurface, describePlacement } from 'konstruktjs'
import { motionFor, motionName, motionRecipe } from '../demo/motion.js'
import { axis, checkSolids, instances, near, vec } from './river-geometry.js'

const river = { heightAt: (x, z) => -.56 + .09 * Math.sin(.78 * x + z * .5), waterAt: 0 }
const build = (options = {}, points = axis(54), site = river) => buildStructure('ruinBridge', points, options, site)
const contains = (part, p, tolerance = 1e-6) => ['x', 'y', 'z'].every(k =>
  p[k] >= part.bounds.min[k] - tolerance && p[k] <= part.bounds.max[k] + tolerance)

test('one intact barrel, four broken springings and one driven crossing share the survey', () => {
  const full = build(), low = build({ detail: 'low' })
  const r = full.plan.ruinBridge
  assert.deepEqual(r.arches.map(s => s.type), ['complete', 'stump', 'stump', 'stump', 'stump'])
  assert.ok(r.fallen.length >= 8 && r.fallen.every(s => s.position.y <= river.heightAt(s.position.x, s.position.z)))
  assert.equal(r.shoulders.length, 4)
  assert.ok(r.pier.footWidth > r.pier.width)
  assert.ok(r.pier.bedY > r.pier.foundationY + .75)
  assert.deepEqual(r.pier.waterline[0], r.pier.waterline.at(-1))
  assert.ok(r.pier.waterline.every(p => p.y === r.waterY))
  assert.deepEqual(full.plan.waterline, r.pier.waterline)
  assert.deepEqual(full.plan.surfaces, low.plan.surfaces)
  assert.deepEqual(full.plan.footings, low.plan.footings)
  for (const key of ['deckPath', 'lanterns', 'seams', 'pier', 'shoulders', 'bearings', 'soffit', 'stairs', 'hoist'])
    assert.deepEqual(r[key], low.plan.ruinBridge[key], key)
  for (const m of [full, low]) {
    const parts = new Map(m.plan.parts.map(p => [p.id, p]))
    for (const { id, position, embed } of m.plan.footings) {
      const toe = vec(position)
      toe.y -= embed
      assert.ok(contains(parts.get(id), toe), id)
      near(position.y, river.heightAt(position.x, position.z))
    }
    for (const seat of r.shoulders) {
      const beam = parts.get(seat.id)
      assert.ok(contains(beam, seat.position))
      assert.ok(m.plan.parts.some(p => ['broken-voussoir', 'arch-backing'].includes(p.role) &&
        contains(p, seat.position) && Math.abs(p.bounds.max.y - seat.position.y) < 1e-6))
      assert.equal(seat.struts.length, 6)
      for (const { id, from, to } of seat.struts) {
        const part = parts.get(id)
        near(beam.bounds.max.y, from.y)
        assert.ok(contains(beam, from) && contains(part, from) && contains(part, to), id)
        assert.ok(m.plan.parts.some(p => ['straining-beam', 'saddle'].includes(p.role) && contains(p, to)), id)
      }
    }
    for (const {id, position} of r.bearings) assert.ok(contains(parts.get(id), position))
    checkSolids(m)
    m.dispose()
  }
})

test('the open way clears a cart, rises on the old arch and connects to the boat landing', () => {
  for (const foundation of ['ruins', 'sound']) {
    const m = build({ foundation })
    const s = m.plan.ruinBridge, walk = createWalkSurface(river)
    walk.add('bridge', m.plan)
    const [left, right] = m.plan.connectors
    near(left.position.y - right.position.y, foundation === 'sound' ? 0 : .84)
    near(left.width, 3.4)
    for (const z of [-1.69, 0, 1.69]) {
      let y = left.position.y
      for (let x = -27; x < 27; x += .071) {
        const hit = walk.sample(x, z, y)
        assert.ok(!hit.blocked && hit.id === 'bridge' && hit.role === 'deck', x + ' ' + z)
        assert.ok(Math.abs(hit.floorY - y) < .02)
        y = hit.floorY
      }
    }
    for (const p of m.plan.parts.filter(p => p.role === 'low-rail' || p.role === 'rail-post')) {
      assert.ok(p.bounds.min.z >= 1.7 || p.bounds.max.z <= -1.7, p.id)
      if (p.role === 'rail-post') assert.ok(p.bounds.max.y - p.bounds.min.y < .56)
    }
    const { top, foot } = s.stairs
    let y = top.y
    for (let x = top.x; x < foot.x; x += .042) {
      const hit = walk.sample(x, top.z, y)
      assert.ok(!hit.blocked && hit.id === 'bridge', 'stair at ' + x)
      y = hit.floorY
    }
    near(y, foot.y)
    assert.ok(s.lanterns.length >= 8)
    if (foundation === 'sound') {
      assert.deepEqual(s.arches, [])
      assert.deepEqual(s.fallen, [])
      assert.equal(s.tollHouse, undefined)
      assert.equal(s.hoist, undefined)
    } else {
      const arc = s.arches[0]
      near(walk.sample((arc.start.x + arc.end.x) / 2, 0, -1).headroom + river.heightAt((arc.start.x + arc.end.x) / 2, 0),
        arc.start.y + arc.radius * Math.cos(Math.PI / 46), 1e-5)
      assert.ok(s.tollHouse.chimney.y > s.tollHouse.ridge.y)
      assert.ok(s.tollHouse.door.z < -s.clearWidth / 2)
    }
    m.dispose()
  }
})

test('splices stay on saddles and the stair bents clear both foundations even on a short survey', () => {
  for (const length of [48, 49.6, 54, 62]) {
    const m = build({ detail: 'low' }, axis(length))
    const { stairs, bearings } = m.plan.ruinBridge
    for (const p of m.plan.parts.filter(p => p.role === 'longitudinal')) {
      for (const end of [p.from, p.to]) {
        if (Math.abs(end.x) >= length / 2 - 1e-6) continue
        const seat = bearings.find(b => Math.abs(b.station - end.x) < 1e-6)
        assert.ok(seat, 'unsupported splice at ' + end.x)
        near(seat.position.y + .27, end.y - p.height / 2)
      }
    }
    const stone = m.plan.parts.filter(p => p.role === 'foundation')
    const pier = Math.max(...stone.filter(p => p.pier === 'pier').map(p => p.bounds.max.x))
    const bank = Math.min(...stone.filter(p => p.pier === 'right').map(p => p.bounds.min.x))
    const piles = m.plan.parts.filter(p => ['landing-pile', 'stair-pile'].includes(p.role))
    assert.ok(stairs.foot.x < bank)
    assert.ok(piles.every(p => p.bounds.min.x > pier && p.bounds.max.x < bank))
    assert.ok(stairs.going >= .216 && stairs.going <= .241)
    m.dispose()
  }
})

test('basket ropes start in the hook and finish at the basket, including emitted vertices', () => {
  const m = build(), { hook, basket } = m.plan.ruinBridge.hoist
  const lines = m.plan.parts.filter(p => p.role === 'basket-sling')
  assert.equal(lines.length, 4)
  for (const p of lines) {
    near(vec(p.from).distanceTo(hook), 0)
    near(p.to.y - basket.y, .529)
    assert.ok(contains(p, hook) && contains(p, p.to))
    near(p.bounds.max.y, hook.y, .021)
  }
  m.dispose()
})

test('basket, rope and pulleys share one travel in metres above the gauge', () => {
  for (const detail of ['full', 'low']) {
    const m = build({ detail, waterLevel: 11.6 }, axis(54), () => 10.74)
    const r = m.plan.ruinBridge, h = r.hoist, rig = createMotionRig(m)
    const pulleys = [['windlass', h.drum, h.drumRadius],
      ['heel-sheave', h.heel, h.sheaveRadius], ['sheave', h.sheave, h.sheaveRadius]]
    const rope = m.plan.parts.find(p => p.role === 'hoist-fall')
    const matrix = name => rig.group.getObjectByName(name).matrix
    const channel = rig.channels[0]
    assert.equal(channel.id, 'basket')
    assert.equal(rig.channels.length, 1)
    for (const basket of [channel.min, channel.max, 1.27]) {
      rig.set({ basket })
      const dy = basket - channel.initial
      const pose = rig.describe(undefined, p => p === rope)
      const now = pose.ruinBridge.hoist
      near(now.basket.y, r.waterY + basket)
      near(now.hook.y, h.hook.y + dy)
      near(vec(rope.from).applyMatrix4(matrix('fall')).distanceTo(h.fall), 0)
      near(vec(rope.to).applyMatrix4(matrix('fall')).y, rope.to.y + dy)
      near(vec(h.hook).applyMatrix4(matrix('basket')).distanceTo(now.hook), 0)
      near(pose.colliders[0].size.y, rope.length - dy)
      for (const [part, p, rad] of pulleys) {
        const point = vec(p)
        point.y += rad
        const spun = point.clone().sub(p).applyAxisAngle(vec(h.axis), -dy / rad).add(p)
        near(point.applyMatrix4(matrix(part)).distanceTo(spun), 0)
      }
    }
    assert.throws(() => rig.set({ basket: h.maxHeight + .1 }), /basket/)
    assert.throws(() => rig.set({ basket: .4, fall: .3 }), /fall/)
    near(channel.value, 1.27)
    rig.reset()
    assert.deepEqual(rig.describe(), describePlacement(m.plan))
    rig.dispose()
    assert.equal(motionName(m), 'Hoist basket')
    assert.match(motionRecipe(m).command, /basket/)
    const preview = motionFor(m)
    for (let i = 0; i <= 50; i++) preview.setProgress(i / 50)
    near(preview.channels[0].value, channel.initial)
    preview.dispose()
    m.dispose()
  }
  const m = build({ foundation: 'sound' })
  assert.equal(motionName(m), '')
  assert.throws(() => createMotionRig(m), /crane/)
  m.dispose()
})

test('both foundations fit the axis limits, oblique remote plots and repeated instances', () => {
  assert.deepEqual(axisLimits('ruinBridge'), [48, 62])
  for (const foundation of ['sound', 'ruins']) {
    for (const length of axisLimits('ruinBridge')) {
      const m = build({ foundation, seed: 68 }, [{x: 96600, z: -31000}, { x: 96600 + .6 * length, z: -31000 + .8 * length }])
      checkSolids(m)
      assert.ok(m.stats.triangles < 146000)
      m.dispose()
    }
    instances('ruinBridge', axis(54), { foundation }, river, (p, q, t) => {
      const a = p.ruinBridge, b = q.ruinBridge
      near(vec(a.seams[0].from).applyMatrix4(t).distanceTo(b.seams[0].from), 0)
      near(vec(a.lanterns[0].center).applyMatrix4(t).distanceTo(b.lanterns[0].center), 0)
      near(vec(a.deckPath.at(-1)).applyMatrix4(t).distanceTo(b.deckPath.at(-1)), 0)
      near(b.pier.foundationY, a.pier.foundationY + 17)
      assert.deepEqual(b.pier.waterline, q.waterline)
      near(vec(a.pier.waterline[0]).applyMatrix4(t).distanceTo(b.pier.waterline[0]), 0)
    })
  }
  const dry = { heightAt: () => -1, waterAt: () => null }
  assert.throws(() => build({}, axis(54), dry), /dry/)
  build({ waterLevel: 0 }, axis(54), dry).dispose()
  assert.throws(() => build({}, axis(30)), RangeError)
  assert.throws(() => build({ foundation: 'other' }), RangeError)
})
