import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, BufferAttribute, BufferGeometry, MeshBasicMaterial, Vector3 } from 'three'
import { courses, TileRoof, tileKinds } from 'konstruktjs/roof'

const slope = [[0, 3, 2], [6, 3, 2], [6, 6, -1], [0, 6, -1]]
const plain = Object.fromEntries(['tile', 'slate', 'bed', 'mortar'].map(z => [z, new MeshBasicMaterial()]))
const laid = (roof, name = 'beaver') => [...roof.instances].filter(([k]) => k.split('-')[0] === name).flatMap(([, p]) => p.matrices)
const places = (roof, name) => laid(roof, name).map(m => new Vector3().setFromMatrixPosition(m))

test('A plane is covered by level courses that stay on it', () => {
  const roof = new TileRoof(), { normal, up } = roof.plane(slope), { width, gauge } = tileKinds.beaver
  assert.ok(normal.distanceTo(new Vector3(0, 1, 1).normalize()) < 1e-9 && up.y > 0)
  assert.ok(Math.abs(roof.tiles / (6 * Math.hypot(3, 3) / width / gauge) - 1) < 0.06)
  for (const p of places(roof)) {
    assert.ok(Math.abs(p.clone().sub(new Vector3(0, 3, 2)).dot(normal)) < 0.02)
    assert.ok(p.x > -0.1 && p.x < 6.1 && p.y < 6 && p.y > 2.9)
  }
})
test('Corner order does not turn a roof inside out', () => {
  const a = new TileRoof(), b = new TileRoof(), n = a.plane(slope).normal, m = b.plane([...slope].reverse()).normal
  assert.ok(n.distanceTo(m) < 1e-9); assert.equal(a.tiles, b.tiles)
})
test('A notch in a concave plane and a skipped field stay empty', () => {
  const notch = new TileRoof(); notch.plane([[0, 3, 2], [2, 3, 2], [2, 4, 1], [4, 4, 1], [4, 3, 2], [6, 3, 2], [6, 6, -1], [0, 6, -1]])
  assert.ok(!places(notch).some(p => p.x > 2.15 && p.x < 3.85 && p.y < 3.85))
  const all = new TileRoof(), part = new TileRoof(); all.plane(slope); part.plane(slope, { skip: (x, y) => y > 2 })
  assert.ok(part.tiles < all.tiles * 0.55 && part.tiles > all.tiles * 0.4)
})
test('The same seed lays the same roof, low detail keeps the places', () => {
  const lay = (seed, detail) => { const r = new TileRoof({ detail }); r.plane(slope, { seed }); return r }
  const key = r => laid(r).flatMap(m => m.elements).join()
  assert.equal(key(lay(4)), key(lay(4))); assert.notEqual(key(lay(4)), key(lay(5))); assert.equal(key(lay(4)), key(lay(4, 'low')))
  const count = r => r.instances.get('beaver').geometry.attributes.position.count
  assert.ok(count(lay(4, 'low')) < count(lay(4)))
})
test('Cut tiles end at a hip, smaller ones lie closer', () => {
  const hip = [[0, 0, 0], [6, 0, 0], [4, 3, -2], [2, 3, -2]], reach = options => {
    const roof = new TileRoof(), box = new Box3(); roof.plane(hip, { kind: 'square', ...options })
    let over = 0
    for (const [, p] of roof.instances) for (const m of p.matrices) {
      const g = p.geometry.clone().applyMatrix4(m); g.computeBoundingBox(); box.copy(g.boundingBox)
      const y = (box.min.y + box.max.y) / 2; over = Math.max(over, y * 2 / 3 - box.min.x, box.max.x - (6 - y * 2 / 3))
    }
    return { over, tiles: roof.tiles }
  }
  const whole = reach({}), cut = reach({ cut: true }), small = reach({ cut: true, size: .5 })
  assert.ok(whole.over > .15 && cut.over < .03 && small.over < .03)
  assert.ok(small.tiles > cut.tiles * 3.4)
  for (const size of [0, -1, NaN]) assert.throws(() => new TileRoof().plane(slope, { size }), RangeError)
})
test('Turned roofs follow profile, facets, angle and centre', () => {
  const roof = new TileRoof(), centre = [10, 2, -5]; roof.turned([[3, 0], [1.5, 1], [0.1, 4]], { centre, sides: 8, ribs: true })
  for (const p of places(roof)) { const r = Math.hypot(p.x - 10, p.z + 5); assert.ok(r < 3.01 && p.y > 1.9 && p.y < 6.1) }
  assert.ok(laid(roof, 'ridge').length > 8 * 10)
  const half = new TileRoof(); half.turned([[3, 0], [0.1, 4]], { to: Math.PI })
  assert.ok(places(half).every(p => p.z < 0.1))
})
test('Hollow tiles climb a hip and stand off the roof', () => {
  const roof = new TileRoof(); roof.ridge([0, 0, 0], [3, 3, 3], { lift: 0.05 })
  const p = places(roof, 'ridge'); assert.equal(p.length, Math.round(Math.hypot(3, 3, 3) / 0.33))
  for (let i = 1; i < p.length; i++) assert.ok(p[i].y > p[i - 1].y)
})
test('A group needs a material for each zone and holds finite geometry', () => {
  const roof = new TileRoof(); roof.plane(slope); roof.plane(slope.map(([x, y, z]) => [x, y, -2 - z]), { kind: 'diamond' }); roof.ridge([0, 6, -1], [6, 6, -1])
  const group = roof.toGroup(plain); assert.ok(group.children.length >= 5)
  for (const m of group.children) assert.ok(m.geometry.attributes.position.count > 0 && m.geometry.attributes.color && [...m.geometry.attributes.normal.array].every(Number.isFinite))
  assert.throws(() => roof.toGroup({ tile: plain.tile }), /Missing roof material/)
})
test('Impossible input is refused', () => {
  const roof = new TileRoof()
  assert.throws(() => roof.plane([[0, 0, 0], [1, 0, 0]]), RangeError)
  assert.throws(() => roof.plane([[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]), /slope/)
  assert.throws(() => roof.plane([[0, 0, 0], [4, 0, 0], [4, 3, -3], [0, 1, -3]]), /one plane/)
  assert.throws(() => roof.plane(slope, { kind: 'thatch' }), /Unknown tile kind/)
  assert.throws(() => roof.ridge([0, 0, 0], [0, 0, 0]), RangeError)
  assert.throws(() => roof.ridge([0, 0, 0], [0, 2, 0]), RangeError)
})
test('Tile heads end at the ridge', () => {
  for (const kind of Object.keys(tileKinds)) {
    const roof = new TileRoof(), box = new Box3(); roof.plane(slope, { kind })
    for (const { geometry, matrices } of roof.instances.values()) { geometry.computeBoundingBox(); for (const m of matrices) box.union(geometry.boundingBox.clone().applyMatrix4(m)) }
    assert.ok(box.max.y < 6.06 && box.max.y > 5.8, kind + ' ends at ' + box.max.y)
  }
})
test('Pans and covers lie in straight files, also round an axis', () => {
  for (const kind of ['roman', 'hollow']) {
    const K = tileKinds[kind], roof = new TileRoof(); roof.plane(slope, { kind })
    assert.ok(Math.abs(roof.tiles / (6 * Math.hypot(3, 3) / K.width / K.gauge) - 1) < 0.1)
    assert.equal(new Set(places(roof, kind).map(p => Math.round(p.x / K.width))).size, Math.floor(6 / K.width + 0.2) + 1)
    const ring = new TileRoof(); ring.turned([[8, 0], [5, 1.2]], { kind })
    const n = Math.round(8 * 2 * Math.PI / K.width), files = places(ring, kind).map(p => (Math.atan2(-p.z, p.x) / 6.283185307 * n + n) % 1)
    assert.ok(files.length > n * 5 && files.every(f => Math.abs(f - 0.5) < 0.01))
    const g = roof.instances.get(kind).geometry
    assert.ok([...g.attributes.normal.array, ...g.attributes.color.array].every(Number.isFinite))
    const low = new TileRoof({ detail: 'low' }); low.plane(slope, { kind })
    assert.ok(low.instances.get(kind).geometry.attributes.position.count < g.attributes.position.count * 0.6)
  }
})
test('Courses step a finished roof and keep its outline', () => {
  const g = new BufferGeometry(), slope = Math.hypot(3, 3), n = Math.SQRT1_2
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 4, 0, 0, 4, 3, -3, 0, 0, 0, 4, 3, -3, 0, 3, -3]), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(Array(6).fill([0, n, n]).flat()), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 4, 0, 4, slope, 0, 0, 4, slope, 0, slope]), 2))
  const out = courses(g, .25, .01), box = q => new Box3().setFromBufferAttribute(q.getAttribute('position')), a = box(g), b = box(out), p = out.getAttribute('position'), off = []
  assert.ok(a.min.distanceTo(b.min) < .02 && a.max.distanceTo(b.max) < .02)
  for (let i = 0; i < p.count; i++) off.push(p.getY(i) * n + p.getZ(i) * n)
  assert.ok(Math.min(...off) > -1e-6 && Math.max(...off) < .01 + 1e-6 && Math.max(...off) > .0099)
  assert.equal(g.getAttribute('position').count, 6)
  assert.throws(() => courses(g, 0), RangeError); g.deleteAttribute('uv'); assert.throws(() => courses(g, .25), TypeError)
})
