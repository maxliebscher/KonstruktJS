import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4 } from 'three'
import { motionFor, motionName, motionRecipe } from '../demo/motion.js'
import { polygonsOverlap } from '../src/timber/path-layout.js'
import { axisLimits, buildStructure, createMotionRig, createWalkSurface, describePlacement } from 'konstruktjs'
import { axis, checkSolids, instances, near, vec } from './river-geometry.js'

const points = axis(13)
const river = { heightAt: (x, z) => z < -7.42 ? .62 : -2.12 + .04 * Math.sin(x + z), waterAt: 0 }
const build = (options = {}, site = river, path = points) => buildStructure('shipMill', path, options, site)
const area = ring => {
  const o = ring[0]
  return Math.abs(ring.reduce((a, p, i) => {
    const q = ring[(i + 1) % ring.length]
    return a + (p.x - o.x) * (q.z - o.z) - (p.z - o.z) * (q.x - o.x)
  }, 0)) * .5
}

test('displacement follows the two loads and the wetted contours follow the planking', () => {
  const m = build(), loaded = build({ houseMass: 38500, outriggerMass: 8250, detail: 'low' })
  for (const model of [m, loaded]) {
    const { hulls, wheel, waterY } = model.plan.shipMill
    const [main, outer] = hulls
    assert.ok(main.length > outer.length && main.beam > outer.beam)
    assert.deepEqual(model.plan.waterline, main.waterline)
    for (const hull of hulls) {
      assert.deepEqual(hull.waterline.at(-1), hull.waterline[0])
      assert.ok(hull.waterline.every(p => p.y === waterY))
      near(hull.draught, waterY - hull.keelY)
      near(area(hull.waterline), hull.waterplaneArea)
      const bottom = area(hull.bottom), top = area(hull.waterline)
      near(hull.draught * (top + Math.sqrt(bottom * top) + bottom) / 3, hull.mass / 1000)
      const sides = model.plan.parts.filter(p => p.hull === hull.id && p.role === 'hull-strake')
      assert.ok(sides.some(p => p.bounds.max.y === waterY))
    }
    near(wheel.pivot.y - wheel.radius, waterY - wheel.dip)
  }
  for (const [i, h] of m.plan.shipMill.hulls.entries()) assert.ok(loaded.plan.shipMill.hulls[i].draught > h.draught)
  m.dispose()
  loaded.dispose()
})

test('the 9.1 m shaft seats on both hulls, with a clear sweep and meshing crown and lantern', () => {
  const m = build({ wheelAngle: 17 })
  const { wheel: w } = m.plan.shipMill, { pivot, axis: normal } = w
  const moving = new Set(w.partIds), byRole = role => m.plan.parts.filter(p => p.role === role)
  near(vec(w.shaft.from).distanceTo(w.shaft.to), w.shaft.length)
  near(w.shaft.diameter, .5)
  for (const joist of byRole('stone-joist')) {
    for (const p of [joist.from, joist.to]) {
      const sill = byRole('stone-ledger').find(s => p.x > s.bounds.min.x && p.x < s.bounds.max.x)
      assert.ok(sill && p.z > sill.bounds.min.z && p.z < sill.bounds.max.z)
      near(joist.bounds.min.y, sill.bounds.max.y)
    }
  }
  assert.equal(byRole('wheel-paddle').length, w.paddles)
  assert.equal(byRole('crown-cog').length, w.gear.teeth)
  assert.equal(byRole('lantern-stave').length, w.gear.staves)
  near(w.gear.ratio, w.gear.teeth / w.gear.staves)
  const { spur, runnerRatio } = w.gear
  assert.equal(byRole('spur-cog').length, spur.teeth)
  assert.equal(byRole('stone-nut-stave').length, spur.staves)
  near(spur.ratio, spur.teeth / spur.staves)
  near(runnerRatio, w.gear.ratio * spur.ratio)
  const rpm = 60 * 1.8 * runnerRatio / (3 * 2 * Math.PI * w.radius)
  assert.ok(rpm > 100 && rpm < 105)
  for (const [i, b] of w.bearings.entries()) {
    near(vec(b.center).sub(pivot).cross(normal).length(), 0)
    const base = m.plan.parts.find(p => p.id === b.support)
    near(base.bounds.min.y, m.plan.shipMill.hulls[i].deckY)
    const journal = byRole('wheel-gudgeon').find(p => b.center.z >= p.bounds.min.z && b.center.z <= p.bounds.max.z)
    const block = m.plan.parts.find(p => p.id === b.id)
    near(journal.bounds.min.y, block.bounds.max.y)
  }
  for (const p of m.plan.parts.filter(p => !moving.has(p.id))) {
    const { min, max } = p.bounds
    const dx = Math.max(0, min.x - pivot.x, pivot.x - max.x), dy = Math.max(0, min.y - pivot.y, pivot.y - max.y)
    assert.ok(Math.max(min.z - pivot.z, pivot.z - max.z) > w.width / 2 + .08 || Math.hypot(dx, dy) > w.radius + .08, p.id)
  }
  m.dispose()
})

test('both wooden gears clear their lantern staves through a full tooth pitch', () => {
  const m = build(), rig = createMotionRig(m)
  const { gear } = m.plan.shipMill.wheel
  const mesh = m.group.getObjectByName('wood'), g = mesh.geometry
  // Project the highest tooth and each vertical stave onto the deck.
  // At this height the whole tooth passes between the lantern heads.
  function cap(part) {
    const start = part.triangleStart * 3, n = part.triangleCount / 4 + 1
    const indices = new Set(g.index.array.slice(start, start + 3 * (n - 2)))
    return Array.from(indices, i => vec(mesh.position).fromBufferAttribute(g.attributes.position, i).add(mesh.position))
  }
  const parts = role => m.plan.parts.filter(p => p.role === role)
  const [tooth] = parts('crown-cog').sort((a, b) => b.from.y - a.from.y)
  const staves = parts('lantern-stave').map(cap), corners = cap(tooth)
  const wheel = rig.group.getObjectByName('wheel'), lantern = rig.group.getObjectByName('lantern')
  for (let i = -60; i <= 60; i++) {
    rig.set({ wheel: i / 120 * 360 / gear.teeth })
    const xs = corners.map(p => p.clone().applyMatrix4(wheel.matrix).x)
    const a = Math.min(...xs), b = Math.max(...xs), { min, max } = tooth.bounds
    const projected = [{ x: a, z: min.z }, { x: b, z: min.z }, { x: b, z: max.z }, { x: a, z: max.z }]
    for (const stave of staves)
      assert.ok(!polygonsOverlap(projected, stave.map(p => p.clone().applyMatrix4(lantern.matrix))))
  }
  const [left] = parts('spur-cog').sort((a, b) => a.from.x - b.from.x)
  const outer = cap(left), pins = parts('stone-nut-stave').map(cap)
  const runner = rig.group.getObjectByName('runner')
  const { bounds } = parts('stone-nut-stave')[0]
  assert.ok(left.bounds.min.y > bounds.min.y && left.bounds.max.y < bounds.max.y)
  for (let i = -60; i <= 60; i++) {
    rig.set({ wheel: i / 120 * 360 / (gear.spur.teeth * gear.ratio) })
    const tooth = outer.map(p => p.clone().applyMatrix4(lantern.matrix))
    for (const pin of pins)
      assert.ok(!polygonsOverlap(tooth, pin.map(p => p.clone().applyMatrix4(runner.matrix))))
  }
  rig.dispose()
  m.dispose()
})

test('the studio completes one revolution and returns the landing to its initial height', () => {
  const m = build({ wheelAngle: 293 }), preview = motionFor(m)
  assert.equal(motionName(m), 'Run mill')
  assert.match(motionRecipe(m).command, /rig\.advance/)
  near(preview.duration * 1.8 / 3, 2 * Math.PI * m.plan.shipMill.wheel.radius)
  preview.setProgress(.5)
  near(preview.channels[0].value, 113)
  near(preview.channels[1].value, .32)
  preview.setProgress(1)
  assert.deepEqual(preview.describe(), describePlacement(m.plan))
  preview.dispose()
  m.dispose()
})

test('an idle wheel keeps its endpoint pose and the surveyed anchor toe matches the shank', () => {
  const m = build({ wheelAngle: 360 }), rig = createMotionRig(m)
  rig.advance(0, 2)
  rig.advance(7, 0)
  assert.equal(rig.channels[0].value, 360)
  assert.deepEqual(rig.describe(), describePlacement(m.plan))
  for (const shank of m.plan.parts.filter(p => p.role === 'anchor-shank')) {
    const { position: p, embed } = m.plan.footings.find(f => f.id === shank.id)
    near(p.y, river.heightAt(p.x, p.z))
    near(vec(p).setY(p.y - embed).distanceTo(shank.from), 0)
  }
  rig.advance(1, 3)
  const rimTravel = rig.channels[0].value * Math.PI / 180 * m.plan.shipMill.wheel.radius
  near(rimTravel, 1)
  rig.dispose()
  m.dispose()
})

for (const detail of ['full', 'low']) {
  test('signed flow, sliding landing and two fixed bed anchors at ' + detail + ' detail', () => {
    const m = build({ detail, wheelAngle: 19 }), rig = createMotionRig(m)
    const s = m.plan.shipMill
    const base = describePlacement(m.plan)
    assert.deepEqual(rig.describe(), base)
    rig.advance(1.25, 1.8, .38)
    const next = rig.describe(), current = next.shipMill
    near(current.wheel.angle, 19 + 1.25 * 1.8 * 180 / (Math.PI * 3 * s.wheel.radius))
    near(current.wheel.pivot.y, s.wheel.pivot.y + .38)
    near(current.gangway.tip.y, s.gangway.tip.y + .38)
    near(vec(current.gangway.hinge).distanceTo(current.gangway.tip), s.gangway.length)
    assert.deepEqual(current.gangway.hinge, s.gangway.hinge)
    assert.deepEqual(next.footings, base.footings)
    if (detail === 'full') assert.ok(s.chains.every(c => c.partIds.length % 2 === 1))
    const delta = (current.wheel.angle - 19) * Math.PI / 180
    for (const [channel, angle, axis, p] of [
      ['wheel', delta, s.wheel.axis, s.wheel.pivot],
      ['lantern', -delta * s.wheel.gear.ratio, s.wheel.gear.axis, s.wheel.gear.pivot],
      ['runner', delta * s.wheel.gear.runnerRatio, s.wheel.gear.spur.axis, s.wheel.gear.spur.pivot]
    ]) {
      const probe = vec(s.downstream).add(p)
      const actual = probe.applyMatrix4(rig.group.getObjectByName(channel).matrix)
      const expected = vec(s.downstream).applyAxisAngle(vec(axis), angle).add(p)
      expected.y += .38
      near(actual.distanceTo(expected), 0)
    }
    for (let i = 0; i < 2; i++) {
      const line = current.chains[i]
      assert.deepEqual(line.anchor, s.chains[i].anchor)
      near(line.fairlead.y, s.chains[i].fairlead.y + .38)
      const chain = rig.group.getObjectByName(line.hull)
      near(vec(line.anchor).applyMatrix4(chain.matrix).distanceTo(line.anchor), 0)
      near(vec(s.chains[i].fairlead).applyMatrix4(chain.matrix).distanceTo(line.fairlead), 0)
      assert.ok(current.hulls[i].waterline.every(p => p.y === .38))
    }
    const walk = createWalkSurface(river)
    walk.add('access', next)
    let feet
    const start = next.connectors.find(c => c.id === 'bank').position
    for (let z = start.z; z < -.94; z += .032) {
      const hit = walk.sample(start.x, z, feet)
      assert.ok(!hit.blocked && hit.id === 'access', 'route at ' + z)
      feet = hit.floorY
    }
    rig.advance(1.25, -1.8)
    near(rig.channels[0].value, 19)
    assert.throws(() => rig.set({ wheel: 46, waterLevel: s.maxWaterY + .01 }), RangeError)
    assert.throws(() => rig.advance(-1, 0))
    assert.throws(() => rig.advance(1, Infinity))
    assert.throws(() => rig.set({ lantern: 1 }))
    near(rig.channels[0].value, 19)
    rig.reset()
    assert.deepEqual(rig.describe(), base)
    assert.deepEqual(describePlacement(m.plan), base)
    rig.dispose()
    assert.throws(() => rig.advance(.1, 1))
    m.dispose()
  })
}

test('mill parts, bearings and moving surfaces share one local frame in either detail and in instances', () => {
  const path = [{ x: 78000, z: -31000 }, { x: 78005, z: -30988 }]
  const site = { heightAt: () => 1100, waterAt: 1102 }
  const matrix = new Matrix4().makeRotationY(.78).setPosition(3, -102, 14)
  for (const detail of ['full', 'low']) {
    const m = build({ detail }, site, path)
    checkSolids(m)
    const rig = createMotionRig(m)
    rig.set({ waterLevel: 1102.37, wheel: 258 })
    const s = rig.describe(matrix).shipMill
    near(s.hulls[0].waterline[0].y, 1000.37)
    assert.ok(m.stats.triangles < (detail === 'full' ? 60000 : 7800))
    rig.dispose()
    m.dispose()
  }
  instances('shipMill', points, {}, river, (p, q, t) => {
    near(vec(p.shipMill.hulls[1].outline[4]).applyMatrix4(t).distanceTo(q.shipMill.hulls[1].outline[4]), 0)
    near(vec(p.shipMill.wheel.axis).transformDirection(t).distanceTo(q.shipMill.wheel.axis), 0)
    near(vec(p.shipMill.wheel.gear.spur.pivot).applyMatrix4(t).distanceTo(q.shipMill.wheel.gear.spur.pivot), 0)
  })
})

test('the survey rejects grounding, impossible bearings and bad loads', () => {
  assert.deepEqual(axisLimits('shipMill'), [12, 16])
  for (const options of [{ houseMass: 1 }, { bankY: 3 }, { outriggerMass: 'wet' }, { wheelAngle: 370 }])
    assert.throws(() => build(options))
  assert.throws(() => build({}, river, axis(7)), /axis/)
  assert.throws(() => build({}, { heightAt: () => -.24, waterAt: 0 }), /ground/)
  assert.throws(() => build({}, { ...river, waterAt: () => null }), /dry/)
})
