import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import * as F from 'konstruktjs/facade'

const front = () => new F.Frame([0, 0], [6, 0]), origin = new Vector3()
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
const bodies = m => [m, ...[...m.shared.values()].map(s => s.mesh)]
const volumeOf = p => { let sum = 0; for (let i = 0; i < p.length; i += 9) sum += new Vector3(...p.slice(i, i + 3)).dot(new Vector3(...p.slice(i + 3, i + 6)).cross(new Vector3(...p.slice(i + 6, i + 9)))) / 6; return sum }
const volume = m => [...m.zones.values()].reduce((s, z) => s + volumeOf(z.position), 0)
/** Edges without a partner of the opposite direction, after joining points closer than 0.01 mm. */
function openEdges(position) {
  const key = i => [0, 1, 2].map(k => Math.round(position[i + k] * 1e5)).join(), count = new Map()
  for (let i = 0; i < position.length; i += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) { const p = key(i + a), q = key(i + b); if (p !== q) { const s = p < q ? 1 : -1, k = s > 0 ? p + '|' + q : q + '|' + p; count.set(k, (count.get(k) ?? 0) + s) } }
  return [...count.values()].filter(Boolean).length
}
function sound(m, limit) {
  assert.ok(m.triangles > 0 && m.triangles < limit, 'triangles: ' + m.triangles)
  for (const { position, normal, uv } of bodies(m).flatMap(b => [...b.zones.values()])) {
    assert.ok([...position, ...normal, ...uv].every(Number.isFinite))
    for (let i = 0; i < normal.length; i += 3) assert.ok(Math.abs(Math.hypot(normal[i], normal[i + 1], normal[i + 2]) - 1) < 1e-3)
  }
}

test('Arch heads are symmetrical and keep their span and rise', () => {
  for (const arch of [F.pointedArch, F.ogeeArch, F.trefoilArch]) for (const [half, rise] of [[.5, .9], [1, 1], [.8, 1.6]]) {
    const p = arch(half, rise), mid = p[(p.length - 1) / 2]
    assert.ok(Math.hypot(p[0][0] + half, p[0][1]) < 1e-9 && Math.hypot(p.at(-1)[0] - half, p.at(-1)[1]) < 1e-9)
    assert.ok(Math.hypot(mid[0], mid[1] - rise) < 1e-9); assert.ok(p.every(([x, y]) => Math.abs(x) <= half + 1e-9 && y >= -1e-9 && y <= rise + 1e-9))
    p.forEach(([x, y], i) => { const q = p[p.length - 1 - i]; assert.ok(Math.abs(x + q[0]) < 1e-9 && Math.abs(y - q[1]) < 1e-9) })
  }
  assert.ok(Math.max(...F.pointedArch(1, .4).map(p => p[1])) === .4)
  assert.throws(() => F.pointedArch(0, 1), RangeError); assert.throws(() => F.ogeeArch(1, 1, { turn: 1 }), RangeError); assert.throws(() => F.trefoilArch(1, 1, { cusp: 1 }), RangeError)
})
test('Foils and stars are closed, anticlockwise and stay inside their radius', () => {
  for (const p of [F.foil(1, 2, .5), F.foil(1, 2, .5, { count: 3 }), F.foil(1, 2, .5, { count: 5 }), F.starOutline(1, 2, .5)]) {
    assert.ok(area(p) > .3 * .25 && area(p) < Math.PI * .25); assert.ok(p.every(([x, y]) => Math.hypot(x - 1, y - 2) < .5 + 1e-9))
  }
  assert.throws(() => F.foil(0, 0, 1, { lobe: .3 }), RangeError)
})
test('Gothic heads work for openings and surrounds', () => {
  for (const head of ['pointed', 'ogee', 'trefoil']) {
    const o = { s: 2, y: 1, w: 1.2, h: 2.4, head }, p = F.openingOutline(o)
    assert.ok(area(p) > 0 && area(p) < 1.2 * 2.4); assert.ok(Math.abs(Math.max(...p.map(q => q[1])) - 3.4) < 1e-9)
    for (const sill of [true, false]) { const m = new F.FacadeMesh(); F.surround(m, front(), o, { sill }); sound(m, 2000) }
  }
  assert.throws(() => F.openingOutline({ s: 0, y: 0, w: 1, h: 2, head: 'horseshoe' }), RangeError)
  assert.throws(() => F.hoodMould(new F.FacadeMesh(), front(), { s: 0, y: 0, w: 1, h: 2, head: 'round' }), RangeError)
})
test('Tracery is a closed body whose holes match the returned outlines', () => {
  for (const foils of ['between', 'above', null]) {
    const m = new F.FacadeMesh(), out = F.tracery(m, front(), 1, 5, 0, { lights: 4, spring: 1.6, rise: .8, top: 3.2, foils, thickness: .2, detail: 'low' })
    assert.equal(out.length, 4 + (foils === 'above' ? 4 : foils ? 3 : 0)); assert.equal(openEdges(m.zones.get('stone').position), 0)
    const open = out.reduce((s, p, i) => s + area(p) - (i < 4 ? 1.6 * (p[1][0] - p[0][0]) : 0), 0)
    assert.ok(Math.abs(volume(m) - (4 * 1.6 - open) * .2) < 1e-6, foils + ' ' + volume(m)); sound(m, 8000)
  }
  const make = o => () => F.tracery(new F.FacadeMesh(), front(), 0, 4, 0, o)
  for (const o of [{ lights: 40 }, { rise: 2, top: 3 }, { head: 'flat' }]) assert.throws(make(o), RangeError)
})
test('Colonnettes, panels and blocks are closed and face outwards', () => {
  for (const detail of ['full', 'low']) for (const twist of [0, .5]) {
    const m = new F.FacadeMesh(); F.colonnette(m, origin, { height: 2, radius: .1, twist, detail }); sound(m, detail === 'low' ? 1500 : 12000)
    const v = volume(m); assert.ok(v > .02 && v < .12, String(v))
  }
  const p = new F.FacadeMesh(); F.piercedParapet(p, front(), 0, 6, 0, { height: .6, coping: .1, depth: .1, pitch: .5, detail: 'low' })
  const [{ mesh, matrices }] = p.shared.values(); assert.equal(matrices.length, 12); assert.equal(openEdges(mesh.zones.get('stone').position), 0)
  assert.ok(Math.abs(volume(mesh) - (.25 - area(F.starOutline(0, 0, .16))) * .1) < 1e-9)
  assert.throws(() => F.colonnette(new F.FacadeMesh(), origin, { height: .3, radius: .1 }), RangeError); assert.throws(() => F.piercedParapet(p, front(), 0, 6, 0, { motif: 'heart' }), RangeError)
})
test('Every gothic part builds on a slanted front and repeats as instances', () => {
  const f = new F.Frame([1, 2], [5, 5])
  for (const detail of ['full', 'low']) {
    const m = new F.FacadeMesh()
    F.hoodMould(m, f, { s: 2, y: 0, w: 1, h: 2, head: 'ogee' }, { drop: .4 }); F.balcony(m, f, 1, 4, 3, { detail }); F.billets(m, f, [[0, 0], [0, 2], [1, 2]]); F.piercedParapet(m, f, 0, 5, 6, { detail, motif: 'quatrefoil' }); F.tracery(m, f, 1, 4, 3, { detail })
    sound(m, detail === 'low' ? 30000 : 90000); assert.ok(bodies(m).length >= 6)
  }
})
test('A balcony stays between its ends, reaches its depth and carries balusters on three sides', () => {
  const m = new F.FacadeMesh(); F.balcony(m, front(), 1, 4, 3, { depth: 1 })
  const p = m.zones.get('stone').position, d = p.filter((_, i) => i % 3 === 2); assert.ok(Math.min(...d) > -1e-6 && Math.max(...d) < 1.1)
  const rails = [...m.shared].find(([k]) => k.startsWith('baluster'))[1].matrices.map(x => new Vector3().setFromMatrixPosition(x))
  assert.ok(rails.some(v => v.x < 1.2) && rails.some(v => v.x > 3.8) && rails.some(v => v.z > .8 && v.x > 2 && v.x < 3))
  assert.throws(() => F.balcony(new F.FacadeMesh(), front(), 0, 2, 1, { baluster: 'square' }), RangeError)
})

test('a box is closed, looks outwards and carries its courses round the corner', () => {
  const m = new F.FacadeMesh(), f = new F.Frame([1, 2], [4, 6], .5); m.box(f, .2, 1.4, 0, 3, -.8, .1, 'stone'); assert.equal(m.triangles, 12)
  const z = m.zones.get('stone'), c = f.at(.8, 1.5, -.35).toArray(); let volume = 0
  for (let i = 0; i < 12; i++) {
    const [a, b, d] = [0, 1, 2].map(k => [0, 1, 2].map(q => z.position[i * 9 + k * 3 + q] - c[q])), n = z.normal.slice(i * 9, i * 9 + 3); assert.ok(a[0] * n[0] + a[1] * n[1] + a[2] * n[2] > .4, 'face looks inwards')
    volume += (a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0])) / 6
    if (Math.abs(n[1]) < .5) for (let k = 0; k < 3; k++) assert.ok(Math.abs(z.uv[(i * 3 + k) * 2 + 1] - z.position[(i * 3 + k) * 3 + 1]) < 1e-9, 'V is not the height')
  }
  assert.ok(Math.abs(volume - 1.2 * 3 * .9) < 1e-9)
})
