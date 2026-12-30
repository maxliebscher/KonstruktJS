import { shaft } from '../classical/moulding.js'
import { random, tau, xyz } from '../crossings/geometry.js'
import { noise3 } from '../ruin/index.js'
import { mortises } from './reuse.js'
import { boss, clampShape, limestone, mix, pierced, recess, rectangle, runnel, samples, settle, shade, survey } from './stone.js'

export const drumLimits = [4, 7]
const polar = (a, r, h) => [r * Math.sin(a), h, r * Math.cos(a)]

// Break across the grain. A jittered square lattice ends at the circular
// rim, so a fault can run across a flute without radiating from the centre.
function fracture(c, f, bottom) {
  const { point, seed } = f, count = bottom.length / 4
  const cut = (x, z) => {
    const d = x + .293 * z - .32 * noise3(3.7 * x, 3.9 * z, seed)
    const fault = Math.min(1, Math.max(0, d * 21))
    const grain = noise3(x * 13, z * 14, seed + 5)
    const h = .018 + .088 * fault + .151 * noise3(x * 3.7, z * 5.2, seed) +
      .052 * grain + .022 * noise3(x * 31, z * 32, seed)
    return shade(point(x, h, z), .766 + .246 * grain - .148 * Math.exp(-Math.abs(d) * 18))
  }
  const lattice = samples(count + 1, i => samples(count + 1, j => {
    const k = i * 371 + j + seed
    const edge = !i || !j || i === count || j === count
    const setup = (n, t) => 2 * (n + (edge ? 0 : .402 * (random(t) - .5))) / count - 1
    const u = setup(j, k), v = setup(i, k + 213)
    const w = Math.max(Math.abs(u), Math.abs(v))
    const a = !w ? 0 : Math.abs(v) > Math.abs(u)
      ? Math.PI * (u / v * .25 + (v > 0 ? 0 : 1))
      : Math.PI * ((u > 0 ? .5 : 1.5) - v / u * .25)
    return cut(.766 * w * Math.sin(a), .766 * w * Math.cos(a))
  }))
  const rim = samples(bottom.length, j => {
    const a = j * tau / bottom.length
    return cut(.766 * Math.sin(a), .766 * Math.cos(a))
  })
  c.grid(lattice, { flat: true })
  c.grid([rim, bottom], { loop: true, flat: true })
}

// The seat for the next drum survives inside the spalled lip. Flutes
// fade at both ends, with a thin strip of dressed stone between them.
function dress(f, height, standing) {
  const { seed, density } = f, divisions = density(10, 6, 2), n = 24 * divisions
  const top = .792, phase = random(seed + 13) * tau
  const profile = shaft(1, height, { taper: .981 }).slice(2, 16)
  const columns = samples(n, i => {
    const a = (i / divisions) * tau / 24, t = i % divisions / divisions
    const light = Math.max(0, Math.sin(Math.PI * t) - .103) ** .68
    const chip = .009 + .028 * noise3(5 * Math.sin(a), 5 * Math.cos(a), seed) +
      .211 * Math.max(0, Math.cos(a + phase)) ** 11 * (.418 + .82 * noise3(18 * Math.sin(a), 18 * Math.cos(a), seed + 389)) +
      .095 * Math.max(0, Math.sin(a - phase)) ** 16
    const h = standing ? 0 : .065 + .073 * Math.sin(a + phase) +
      .148 * noise3(Math.cos(a) * 6.7, Math.sin(a) * 8.9, seed + 94)
    const cut = Math.max(0, Math.cos(a * 3 + phase)) ** 5
    const lo = polar(a, .951 - .043 * light - .062 * cut, h)
    const hi = polar(a, .945 - .043 * light - .177 * chip, height - chip)
    const flank = profile.map(([r, y], j) => {
      const t = j / (profile.length - 1)
      const k = .0019 * Math.sin(y * 17 + a * 16 + seed)
      return polar(a, r - .081 * light + (j ? k : 0), mix(h + .054, height - chip - .048, t))
    })
    return { a, light, lo, hi, flank, chip, cut }
  })
  const probes = []
  for (let i = 0; i < n; i += divisions) {
    const { lo, flank } = columns[i]
    probes.push(lo)
    if (!standing) probes.push(flank[0], flank.at(-1))
  }
  return { columns, probes, top }
}

export function buildDrum(kind, points, o, heightAt) {
  const s = survey(kind, points, o, heightAt, drumLimits, 43)
  const pose = o.pose ?? 'standing', standing = pose === 'standing'
  if (!standing && pose !== 'fallen') throw new RangeError('Choose a standing or fallen drum.')
  const scale = s.length / 2, h = (standing ? 1.53 : 1.082) + .126 * random(s.seed + 17)
  const tilt = standing ? 0 : 79 + Math.floor(9 * random(s.seed + 91))
  const { columns, probes, top } = dress(s, h, standing)
  const f = settle(s, tilt, scale, probes, (standing ? .24 : .223) * scale, standing ? 0 : -h * scale / 2)
  f.fragment.pose = pose
  const { point, density, seed } = f
  const map = (x, z) => point(x, h, z), holes = []
  const drill = (kind, shape, d) => recess(f, holes, kind, map, shape, f.y.clone().multiplyScalar(-d))
  drill('dowel', rectangle(0, 0, .143, .143), .319)
  for (const sign of [-1, 1]) {
    drill('clamp', clampShape(-.134, sign * .565, .691), .092)
    const count = density(12, 8, 5)
    runnel(f, holes, map, f.y, samples(count, i => {
      const t = i / (count - 1)
      return [.05 + .42 * t, sign * (.566 + .019 * Math.sin(7.624 * t + sign) - .032 * t)]
    }), .011, .018)
  }
  const mount = mortises(f, holes, map, [standing ? .534 : .239, 0], [0, 1/scale],
    [(standing ? 1 : 1/f.x.y)/scale, 0], f.u, standing)
  const ring = fn => columns.map(col => fn(col))
  const part = f.add('fluted-drum', limestone, c => {
    const bottom = ring(({ lo }) => shade(point(...lo), .798))
    const shoulder = ring(({ hi }) => shade(point(...hi), .839))
    const stations = columns[0].flank.map((_, i) => i)
      .filter(i => !i || i === 13 || i % density(1, 2, 5) === 0)
    const grooves = stations.map(i => ring(({ flank, light, a, cut }) =>
      shade(point(...flank[i]), 1.062 - .37 * light - .176 * cut * Math.cos(a + i * .111) ** 2)))
    c.grid([bottom, grooves[0]], { loop: true, flat: true })
    c.grid(grooves, { loop: true })
    c.grid([grooves.at(-1), shoulder], { loop: true, flat: true })
    const boundary = ring(({ a }) => [top * Math.sin(a), top * Math.cos(a)])
    const rows = [shoulder], count = density(6, 3, 2)
    for (let i = 1; i < count; i++) rows.push(ring(({ a, hi, chip }) => {
      const t = i / count, p = polar(a, top, h), b = p.map((v, j) => mix(hi[j], v, t))
      b[1] += .537 * chip * Math.sin(Math.PI * t) * (noise3(18 * b[0], 24 * b[2], seed) - .21)
      return shade(point(...b), .902 + .278 * noise3(8 * a, i, seed + 32))
    }))
    c.grid([...rows, boundary.map(p => map(...p))], { loop: true, flat: true })
    pierced(c, boundary, map, f.y, holes, .947)
    const back = f.y.clone().negate(), center = point(0, 0, 0)
    if (standing) {
      for (const [i, p] of bottom.entries()) c.triangle(center, p, bottom[(i + 1) % bottom.length], back, .707)
    } else fracture(c, f, bottom)
  })
  const chipped = columns.filter((_, i) => i % (columns.length / 24) === 0)
    .reduce((a, b) => a.chip > b.chip ? a : b)
  f.fragment.breaks.push({ id: part.id, age: 'fresh', position: xyz(point(...chipped.hi)) },
    { id: part.id, age: 'old', position: xyz(point(...(standing ? columns[0].hi : columns[0].lo))) })
  for (const sign of [-1, 1]) boss(f, map, f.y, -.419, sign * .307, .22, .207, .173)
  mount?.(part)
  return f.m.compile()
}
