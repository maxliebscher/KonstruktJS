import { abacus, bellRadius } from '../classical/orders.js'
import { moulding, shaft } from '../classical/moulding.js'
import { clip } from '../workshop/mill-parts.js'
import { random, tau, xyz } from '../crossings/geometry.js'
import { measure } from '../river/parts.js'
import { noise3 } from '../ruin/index.js'
import { mortises } from './reuse.js'
import { foliage } from './foliage.js'
import { boss, clampShape, heart, limestone, mix, pale, pierced, recess, rectangle, runnel, samples, settle, shade, survey } from './stone.js'

export const capitalLimits = [5, 7]

function torn(seed, r, a) {
  const x = r * Math.sin(a), z = r * Math.cos(a)
  return Math.min(-.335, -.414 + .18 * (noise3(x * 2.163, z * 2.79, seed) - .5) +
    .079 * (noise3(x * 8.44, z * 7.24, seed + 11) - .5) + .051 * Math.sin(2 * a) * r)
}

// A fluted neck with the astragal of the standing order. The break
// follows every flute and returns around a square leaded dowel hole.
function neck(f) {
  const { point, density, seed } = f, count = 24 * density(8, 4, 2)
  const ring = fn => samples(count, i => {
    const a = i * tau / count, flute = Math.abs(Math.sin(12 * a)) ** .63
    const [r, h, tone] = fn(a, flute)
    return shade(point(r * Math.sin(a), h, r * Math.cos(a)), tone)
  })
  const edge = (a, v) => .984 - .062 * v
  const square = a => .083 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
  const toe = ring((a, v) => [edge(a, v), torn(seed, edge(a, v), a), .85])
  const hole = ring(a => [square(a), -.409, .65])
  const inner = ring(a => [square(a), -.205, .25])
  const part = f.add('broken-neck', limestone, c => {
    const shoulder = ring((a, v) => [1 - .061 * v, torn(seed, edge(a, v), a) + .033, 1 - .25 * v])
    c.grid([toe, shoulder], { loop: true, flat: true })
    const shaftEnd = ring((a, v) => [1 - .056 * v, -.278, 1 - .31 * v])
    c.grid([shoulder, shaftEnd, ring((a, v) => [1, -.24, .81 + .16 * v])], { loop: true })
    const lip = shaft(1, 1.1, { taper: 1 }).slice(-9)
    const profile = lip.filter((_, i) => i < 3 || !(i % density(1, 2, 3)) || i === lip.length - 1)
    c.grid(profile.map(([r, y]) => ring(() => [r, y - 1.1, y === 1.1 ? .78 : 1])), { loop: true })
    c.grid([ring(() => [1.04,0,.78]),ring(() => [.95,0,.67])], { loop:true })
    const face = [hole], n = density(10, 5, 2)
    for (let j = 1; j < n; j++) face.push(ring((a, v) => {
      const t = (j + .23 * Math.sin(11 * a + j * 2.42)) / n
      const r = mix(square(a), edge(a, v), t)
      return [r, mix(-.409, torn(seed, r, a), Math.min(1, t * 5)), .855 + .27 * noise3(34 * a, j, seed)]
    }))
    c.grid([...face, toe], { loop: true, flat: true })
    c.grid([hole, inner], { loop: true, reverse: true })
    const center = point(0, -.205, 0)
    for (let i = 0; i < count; i++) c.triangle(center, inner[i], inner[(i + 1) % count], f.y.clone().negate(), .31)
  })
  const corners = r => samples(4, i => xyz(r[count / 8 + i * count / 4]))
  f.fragment.holes.push({ kind: 'dowel', mouth: corners(hole), bed: corners(inner) })
  f.fragment.breaks.push({ id: part.id, age: 'old', position: xyz(toe[0]) })
}

function kalathos(f) {
  const { density, point } = f, n = density(88, 52, 28)
  const sections = [[.982, 0], [.98, .015], ...samples(density(13, 8, 4), i => {
    const h = .073 + 1.825 * i / (density(13, 8, 4) - 1)
    return [bellRadius(h / 2.3), h]
  }), [1.151,1.934], [1.167,1.968], [1.213,1.985], [1.215,2.0]]
  f.add('bell', heart, c => c.grid(sections.map(([r, h]) => samples(n, i => {
    const a = i * tau / n
    return shade(point(r * Math.sin(a), h, r * Math.cos(a)), .669 + .143 * Math.cos(a * 8 + .73 * h))
  })), { loop: true }))
}

function abrasion(seed, x, y, z) {
  return .006 * Math.sin(x * 22 + y * 31 + seed) + .003 * Math.sin(z * 51 + seed)
}

// One broken corner cuts through the whole run of the cyma. The ends
// of every moulding reach the same torn face, including the small fillet.
function slab(f) {
  const { density, seed, point } = f
  const raw = abacus(1, .12, .16, density(16, 10, 6))
  const limit = 1.404 + random(seed + 12) * .172
  const rim = clip(raw, (x, z) => limit + x - z)
  const gap = rim.findIndex(([x, z], i) => {
    const [u, v] = rim[(i + 1) % rim.length]
    return Math.abs(x - z + limit) < 1e-6 && Math.abs(u - v + limit) < 1e-6
  })
  const curve = [...rim.slice(gap + 1), ...rim.slice(0, gap + 1)]
  // Intersect the actual bowed edge, independent of its chord count.
  const k = .12 / .92 ** 2, t = (Math.sqrt(1 + 4 * k * (limit - .88)) - 1) / (2 * k)
  for (const i of [0, curve.length - 1])
    curve[i] = -curve[i][0] > curve[i][1] ? [t - limit, t] : [-t, limit - t]
  const carved = moulding([1.418,2.0], ['reversa',1.46,2.073], [1.463,2.154],
    ['ovolo',1.515,2.225], [1.55,2.229], [1.55,2.282], [1.532,2.3])
  const profile = carved.filter((_, i) => i === 0 || i === 9 || i === 10 || i >= 16 || !(i % density(2, 4, 9)))
  const rings = [], breaks = [], divisions = density(20, 12, 6)
  for (const [r, y] of profile) {
    const border = curve.map(([x, z], i) => {
      const k = abrasion(seed, x, y, z)
      const loss = (i === 0 || i === curve.length - 1) ? .034 * noise3(x, y * 29, seed) : 0
      return [x * (r + k - loss), z * (r + k - loss)]
    })
    rings.push(border)
    const [x, z] = border.at(-1), [X, Z] = border[0]
    const broken = samples(divisions + 1, i => {
      if (!i) return border.at(-1)
      if (i === divisions) return border[0]
      const t = i / divisions
      const g = .119 * (noise3(t * 9.46, y * 16.3, seed + 3) - .82)
      return [mix(x, X, t) - g, mix(z, Z, t) + g]
    })
    breaks.push(broken)
  }
  const cap = i => [...rings.at(i), ...breaks.at(i).slice(1, -1)]
  const face = (x, z) => point(x, 2.3, z), holes = []
  const drill = (kind, shape, d) => recess(f, holes, kind, face, shape, f.y.clone().multiplyScalar(-d))
  drill('dowel', rectangle(0, 0, .185, .185), .276)
  for (const sign of [-1, 1]) {
    drill('clamp', clampShape(-.363, sign * .829), .11)
    const n = density(17, 12, 6)
    const run = samples(n, i => {
      const t = i / (n - 1)
      return [-.105 + (sign > 0 ? 1.14 : .883) * t, sign * (.859 + .043 * Math.sin(t * 3.32) +
        .024 * noise3(seed + sign, t * 9.11, 0))]
    })
    runnel(f, holes, face, f.y, run, .022, .026)
    boss(f, face, f.y, -.994, sign * .573, .326, .352, sign < 0 ? .233 : .143)
  }
  const mount = mortises(f, holes, face, [.225, 0], [0, 1/f.scale], [1/(f.scale * f.x.y), 0], f.u)
  const part = f.add('abacus', pale, c => {
    const band = rings.map((row, i) => row.map(([x, z]) => point(x, profile[i][1], z)))
    for (let i = 1; i < band.length; i++) c.grid([band[i - 1], band[i]], { tone: i === 1 ? .76 : 1 })
    c.grid(breaks.map((row, i) => row.map(([x, z], j) =>
      shade(point(x, profile[i][1], z), .943 + .274 * random(i * 5713 + j * 738 + seed)))), { flat: true })
    pierced(c, cap(-1), face, f.y, holes, .96)
    pierced(c, cap(0), (x, z) => point(x, 2, z), f.y.clone().negate(), [], .71)
  })
  mount?.(part)
  f.fragment.breaks.push({ id: part.id, age: 'fresh', position: xyz(face(...breaks.at(-1)[Math.floor(divisions / 2)])) })
}

export function buildCapital(kind, points, o, heightAt) {
  const s = survey(kind, points, o, heightAt, capitalLimits, 71)
  const tilt = measure(o.tilt, 'tilt', 55, 74, 65), rad = tilt * Math.PI / 180
  const crest = 1.55 + abrasion(s.seed, -1, 2.282, -.92)
  const top = 2.282 * Math.cos(rad) + crest * Math.sin(rad)
  const side = 2.229 * Math.cos(rad) - 1.55 * Math.sin(rad)
  const scale = s.length / (top - side - .125)
  const probes = samples(24, i => {
    const a = tau * i / 24
    return [.984 * Math.sin(a), torn(s.seed, .984, a), .984 * Math.cos(a)]
  })
  for (const z of [-.92, .92]) {
    const radius = 1.55 + abrasion(s.seed, 1, 2.229, z)
    probes.push([radius, 2.229, z * radius, 'abacus'])
  }
  const foot = Math.min(...probes.map(([x, y]) => y * Math.cos(rad) - x * Math.sin(rad)))
  const f = settle(s, tilt, scale, probes, (top - foot) * scale - s.length, -.93 * scale)
  neck(f)
  kalathos(f)
  foliage(f)
  slab(f)
  return f.m.compile()
}
