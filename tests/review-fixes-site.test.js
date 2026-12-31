import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BatchedMesh, BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderLib, Vector3, BufferAttribute } from 'three'
import { FacadeMesh, Frame } from '../src/facade/index.js'
import { createPlaster, createPlasterSet, createPlasterWall } from '../src/plaster/index.js'
import { logHouse, logHouseZones } from '../src/loghouse/index.js'
import { breakGroup } from '../src/ruin/index.js'
import { Sitework, hoarding } from '../src/site/index.js'
import { TileRoof, findValleys } from '../src/roof/index.js'
import { buildStructure } from '../src/index.js'
import { createWetness } from '../src/index.js'
import { createWetness as createNodeWetness } from '../src/terrain/webgpu.js'

const set = createPlasterSet()
const compile = material => { const s = { uniforms: {}, defines: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }; material.onBeforeCompile(s); return s }

test('plaster ground, origin and relief distances are measured in metres', () => {
  const plaster = createPlaster({ detail: 'low', shared: set, ground: 6, unit: 2, origin: [4, 2, 0] })
  const material = plaster.face?.('wall') ?? plaster.plain, s = compile(material)
  assert.equal(s.uniforms.plGround.value, 3); assert.deepEqual(s.uniforms.plOrigin.value.toArray(), [2, 1, 0])
  assert.ok(!/length\( vViewPosition \) \)/.test(s.fragmentShader) && !s.fragmentShader.includes('vPlGround = plasterGround;') && !s.vertexShader.includes('vPlGround = plasterGround;'))
})
test('near and far walls count their UVs from the same origin', () => {
  const plaster = createPlaster({ finish: 'ashlar', detail: 'low', shared: set })
  const wall = createPlasterWall({ frame: new Frame([0, 0], [4, 0]), outline: [[0, 0], [4, 0], [4, 3], [0, 3]], plaster, origin: [1, .5] })
  let near; wall.group.traverse(o => { if (o.name === 'plaster-relief') near = o })
  const p = near.geometry.attributes.position, uv = near.geometry.attributes.uv, offsets = new Set()
  for (let i = 0; i < p.count; i += 7) if (Math.abs(p.getZ(i)) < .2) offsets.add(Math.round((p.getX(i) - uv.getX(i)) * 2) / 2)
  assert.ok(offsets.has(1), [...offsets].join())
})
test('a log house with no eaves, and a deep hipped house', () => {
  const zones = Object.fromEntries(logHouseZones.map(z => [z, new MeshBasicMaterial()]))
  const build = o => { const m = new FacadeMesh(); logHouse(m, o); return [...m.toGroup(zones).children] }
  for (const mesh of build({ eaves: 0 })) assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
  const points = build({ width: 4, depth: 12, roof: 'hipped', hip: .5 }).flatMap(mesh => { const p = mesh.geometry.attributes.position; return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i)) })
  const top = Math.max(...points.map(p => p.y))
  assert.ok(Math.max(...points.filter(p => p.y > top - .05).map(p => Math.abs(p.x))) < .5)
})
test('a wall arbor accepts its own default brackets', () => {
  buildStructure('vineArbor', [{ x: 0, z: 0 }, { x: 3.4, z: 0 }], { mount: 'wall' })
})
test('breaking keeps instance colours, every material and the values of normalized attributes', () => {
  const source = new Group(), many = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 2)
  for (let i = 0; i < 2; i++) { many.setMatrixAt(i, new Matrix4().makeTranslation(i * 3, 5, 0)); many.setColorAt(i, new Color(i ? 0x00ff00 : 0xff0000)) }
  const two = new Mesh(new BoxGeometry(), Array.from({ length: 6 }, () => new MeshBasicMaterial())); two.name = 'two'
  const geometry = new BoxGeometry(), colour = new BufferAttribute(new Uint8Array(geometry.attributes.position.count * 3).fill(255), 3, true); geometry.setAttribute('color', colour)
  const bytes = new Mesh(geometry, new MeshBasicMaterial()); bytes.name = 'bytes'
  source.add(many, two, bytes)
  const out = breakGroup(source, () => 10)
  const copy = out.children.find(o => o.isInstancedMesh), c = new Color()
  assert.ok(copy.instanceColor); copy.getColorAt(1, c); assert.equal(c.getHex(), 0x00ff00)
  const faces = out.children.filter(o => o.name === 'two'); assert.equal(faces.length, 6); assert.ok(faces.every(o => o.material.isMaterial))
  assert.equal(Math.max(...out.children.find(o => o.name === 'bytes').geometry.attributes.color.array), 1)
})
test('a hoarding gate at an end of the fence leaves sound faces', () => {
  for (const gate of [[0, 2], [8, 10]]) {
    const s = new Sitework({ seed: 8 }); hoarding(s, { to: 10, gate })
    for (const [name, g] of s.geometries()) assert.ok(g.attributes.normal.array.every(Number.isFinite), name)
  }
})
test('valleys do not depend on the order of the triangles', () => {
  const quad = (a, b, c, d) => [[a, b, c], [a, c, d]]
  const [s1, s2] = quad([-10, 0, 10], [10, 0, 10], [10, 10, 0], [-10, 10, 0]), [w1, w2] = quad([3, 2, 12], [3, 2, 0], [0, 5, 0], [0, 5, 12])
  const lengths = list => findValleys(list.flat(2)).map(v => v.a.distanceTo(v.b).toFixed(3))
  for (const list of [[s1, w1, w2, s2], [w1, s1, s2, w2]]) assert.deepEqual(lengths(list), lengths([s1, s2, w1, w2]))
})
test('ribs of a turned roof take the palette of the roof', () => {
  const colours = palette => { const roof = new TileRoof(); roof.turned([[3, 0], [0, 3]], { ribs: true, palette, sides: 8 }); return [...roof.instances].filter(([name]) => name === 'ridge').flatMap(([, p]) => p.colours.map(c => c.r - c.b)) }
  const only = hex => ({ base: [hex], old: [hex], fresh: [hex], oldShare: 0, freshShare: 0 })
  const blue = colours(only(0x0000ff)), red = colours(only(0xff0000))
  assert.ok(red.length && red.reduce((a, b) => a + b, 0) - blue.reduce((a, b) => a + b, 0) > .2 * red.length)
})
test('a rear leaf too low to lay is not reported as the top', () => {
  const { plan } = buildStructure('bondedWall', [{ x: 0, z: 0 }, { x: 3, z: 0 }], { shape: 'backed', height: .4, bedHeight: .34 })
  assert.equal(plan.bond.topY, plan.bond.rimY)
})
test('the latch pin ends where its plan says', () => {
  const { plan } = buildStructure('shipMill', [{ x: 0, z: 0 }, { x: 14, z: 0 }], {}, () => -2)
  for (const pin of plan.parts.filter(p => p.role === 'latch-pin')) for (const axis of ['x', 'y', 'z']) assert.ok(Math.abs((pin.from[axis] + pin.to[axis]) / 2 - (pin.bounds.min[axis] + pin.bounds.max[axis]) / 2) < .005, axis)
})
test('both renderer paths refuse a second set of wetness', () => {
  for (const create of [createWetness, createNodeWetness]) {
    const mesh = new Mesh(new BoxGeometry(), new MeshStandardMaterial()), first = create(mesh, 0)
    assert.throws(() => create(mesh, 0), /already has wetness/); first.dispose()
  }
})
test('wetness reads batch matrices and follows a changed geometry', () => {
  const batch = new BatchedMesh(2, 100, 200, new MeshStandardMaterial()), id = batch.addGeometry(new BoxGeometry())
  batch.setMatrixAt(batch.addInstance(id), new Matrix4().makeTranslation(20, 0, 0))
  const seen = [], wet = createWetness(batch, (x, z) => { seen.push(x); return 0 })
  assert.ok(Math.max(...seen) > 19, Math.max(...seen)); wet.dispose()
  const mesh = new Mesh(new BoxGeometry(), new MeshStandardMaterial()), places = [], own = createWetness(mesh, x => { places.push(x); return 0 })
  mesh.geometry.translate(30, 0, 0); places.length = 0; own.update()
  assert.ok(Math.max(...places) > 29); own.dispose()
})
