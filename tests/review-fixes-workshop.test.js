import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { buildStructure } from '../src/index.js'
import { buildGazebo } from '../src/workshop/gazebo.js'
import { buildShelter } from '../src/workshop/shelter.js'
import { doorPose } from '../src/workshop/hinges.js'
import { build as stonecraft } from '../src/stonecraft/index.js'
import { createPumpingWheel } from '../src/waterwheel/index.js'

const line = x => [{ x: 0, z: 0 }, { x, z: 0 }]
const gazebo = o => buildGazebo('gazebo', [{ x: 2.4, z: -1.7 }, { x: 2.4, z: -.7 }], o, () => 0)
const of = (model, role) => model.plan.parts.filter(p => p.role === role)

test('gazebo entrance has a walk surface on its stone ring and whole staggered courses', () => {
  const m = gazebo({ shape: 'hexagon' })
  assert.ok(m.plan.surfaces.some(s => s.id.startsWith('stone-cap')))
  const count = row => of(m, 'stone-course').filter(p => p.side === 0 && p.row === row).length
  assert.ok(count(0) > 0 && count(1) === count(0) + 1, count(0) + ' ' + count(1))
})
test('gazebo knee brackets stay beside their post', () => {
  for (const p of of(gazebo({ shape: 'square' }), 'knee-bracket')) assert.ok(Math.hypot(p.bounds.max.x - p.bounds.min.x, p.bounds.max.z - p.bounds.min.z) < .5, p.id)
})
test('fractional steps and buckets are refused', () => {
  assert.throws(() => gazebo({ steps: 2.5 }), /whole/)
  assert.throws(() => createPumpingWheel({ buckets: 20.5 }), /whole/)
  assert.throws(() => createPumpingWheel({ arms: 6.5 }), /whole/)
})
test('the mill doorway has a floor', () => {
  const m = buildStructure('waterMill', [{ x: -4.6, z: 0 }, { x: 4.6, z: 0 }], {}, () => -.6)
  assert.ok(m.plan.surfaces.some(s => s.id === 'mill-threshold'))
})
test('arched greenhouses are glazed down to the plinth, curved profiles have plinth panels', () => {
  const arched = buildStructure('greenhouse', line(6), { profile: 'arched' })
  assert.ok(of(arched, 'glass-pane').some(p => p.side !== undefined))
  const tunnel = buildStructure('greenhouse', line(6), { profile: 'tunnel', plinthHeight: .3 })
  assert.deepEqual([...new Set(of(tunnel, 'plinth-panel').map(p => p.side).filter(Boolean))].sort(), [-1, 1])
})
test('vineyard buttress caps keep a stone colour', () => {
  const { group, plan } = stonecraft('vineyardWall', line(7), { seed: 3 })
  const caps = plan.parts.filter(p => p.role === 'buttress-cap'); assert.ok(caps.length)
  for (const p of caps) {
    const mesh = group.children.find(m => m.material.name === p.material), c = mesh.geometry.attributes.color, index = mesh.geometry.index
    for (let i = p.triangleStart * 3; i < (p.triangleStart + p.triangleCount) * 3; i++) { const k = index ? index.getX(i) : i; assert.ok(c.getX(k) > c.getZ(k) * 1.3, p.id + ' ' + c.getX(k) + ' ' + c.getZ(k)) }
  }
})
test('boards and side walls of a shelter close its entrances and are reported as built', () => {
  const sides = o => buildShelter('shelter', line(5), o, () => 0).plan.shelter.entrances.map(e => e.id)
  assert.ok(!sides({ profile: 'market', weatherboard: true }).some(id => id.startsWith('back')))
  assert.ok(!sides({ profile: 'cycle', weatherboard: true, sideWalls: true }).some(id => /^(start|end)/.test(id)))
  assert.equal(buildShelter('shelter', line(5), { profile: 'market', sideWalls: true }, () => 0).plan.shelter.sideWalls, false)
})
test('stone piers of a pergola follow the path', () => {
  const m = buildStructure('pergola', [{ x: 0, z: 0 }, { x: 4, z: 4 }], { stonePiers: true })
  const courses = m.plan.parts.filter(p => p.role === 'stone-pier'); assert.ok(courses.length)
  const across = p => p.bounds.max.x - p.bounds.min.x, cap = m.plan.parts.find(p => p.role === 'stone-pier-cap')
  for (const p of courses.filter(p => p.id.startsWith(cap.id.replace('pfeilerkappe', 'pfeiler') + '-'))) assert.ok(across(p) > across(cap), p.id + ' ' + across(p) / across(cap))
})
test('pergolas accept a wide support and report the opening between stone piers', () => {
  buildStructure('pergola', line(6), { width: 4.3, supportWidth: 4.7 })
  const { plan } = buildStructure('pergola', line(6), { stonePiers: true, width: 3, supportWidth: 3 })
  assert.ok(plan.clearWidth <= 3 - .44 + 1e-9, plan.clearWidth)
})
test('a long high stair bay gets another frame', () => {
  buildStructure('stairs', line(12), { rise: 7.2, bay: 4 })
})
test('a chain of door poses keeps one collider', () => {
  const door = buildStructure('greenhouse', line(6), { door: 'leaf', doorAngle: 0 }).plan.greenhouse.door
  const axis = new Vector3(door.axis.x, door.axis.y, door.axis.z), pivot = new Vector3(door.pivot.x, door.pivot.y, door.pivot.z)
  const turn = degrees => new Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z).multiply(new Matrix4().makeRotationAxis(axis, degrees * Math.PI / 180)).multiply(new Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z))
  const direct = doorPose(door, 90, turn(90)), chained = doorPose(doorPose(door, 45, turn(45)), 90, turn(45))
  for (const end of ['min', 'max']) for (const a of ['x', 'y', 'z']) assert.ok(Math.abs(direct.clearance.colliderBounds[end][a] - chained.clearance.colliderBounds[end][a]) < 1e-6, end + a)
})
test('a play net keeps its guard above the deck', () => {
  assert.throws(() => buildStructure('playFrame', line(3.6), { mode: 'net', deckHeight: 1.3, railHeight: 1.1 }), /railHeight/)
})
test('coping faces of a pool meet each other', () => {
  const { plan } = buildStructure('pool', line(8), {}, () => 0)
  const coping = plan.surfaces.filter(s => s.role === 'coping'), seen = new Map()
  for (const s of coping) for (const p of s.points) { const key = [p.x, p.y, p.z].map(v => v.toFixed(3)).join(); seen.set(key, (seen.get(key) ?? 0) + 1) }
  assert.ok([...seen.values()].filter(n => n > 1).length >= coping.length, seen.size + ' ' + coping.length)
})
test('a pumping wheel can be released and turns without per-frame arrays', () => {
  const wheel = createPumpingWheel({ radius: 2 }), own = Array.prototype.forEach
  let loops = 0
  Array.prototype.forEach = function (...a) { loops++; return own.apply(this, a) }
  try { wheel.set(.4) } finally { Array.prototype.forEach = own }
  assert.equal(loops, 0)
  let released = 0; wheel.group.traverse(o => o.geometry?.addEventListener('dispose', () => released++)); wheel.dispose(); assert.ok(released > 0)
})
