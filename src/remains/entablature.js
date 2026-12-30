import { moulding } from '../classical/moulding.js'
import { random, up, xyz } from '../crossings/geometry.js'
import { ashlar } from '../river/ashlar.js'
import { noise3 } from '../ruin/index.js'
import { box, frame } from '../workshop/mill-parts.js'
import { mortises } from './reuse.js'
import { boss, clampShape, limestone, mix, pale, pierced, recess, rectangle, runnel, samples, settle, shade, survey } from './stone.js'

export const entablatureLimits = [6, 11]
const back = -.974, frieze = 1.016, dentilBed = 1.084

// The two pieces share the complete section, the line of fracture and
// the dentil pitch. Only the arrises have lost material independently.
function section(density) {
  const part = [[.9,0],[.946,.069],[.946,.493],[.979,.519],[.979,.779],[1.022,.804],[1.022,.942]]
  function band(profile, ...step) {
    const curve = moulding(part.at(-1), [profile, ...step])
    const stride = density(1, 2, 4)
    for (let i = stride; i < curve.length - 1; i += stride) part.push(curve[i])
    part.push(curve.at(-1))
  }
  band('torus', 1.029, 1.029, .046)
  part.push([1.059,1.034])
  band('reversa', 1.164, 1.16)
  part.push([1.178,1.166],[1.178,1.225],[frieze,1.238])
  const first = part.length - 1, n = density(11, 6, 3)
  for (let i = 1; i <= n; i++) part.push([frieze, 1.238 + .844 * i/n])
  const last = part.length - 1
  part.push([1.113,2.088],[1.113,2.159],[dentilBed,2.167],[dentilBed,2.407],[1.336,2.42],[1.336,2.462])
  band('ovolo', 1.429, 2.602)
  part.push([1.488,2.612],[1.488,2.74],[1.427,2.752])
  band('recta', 1.578, 2.948)
  part.push([1.584,2.958],[1.584,3.012],[1.553,3.035])
  return { part, first, last }
}

function piece(f, sign, section, span, broken, pitch, count) {
  const { density, m, seed, point } = f, { part, first, last } = section
  const side = sign < 0 ? 1 : 0, n = density(22, 12, 5)
  const open = part.map(([z, y]) => samples(n + 1, i => {
    const q = mix(back, z, i/n)
    return [broken(y, q), y, q]
  }))
  const end = part.map(([z, y]) => samples(n + 1, i => {
    const q = mix(back, z, i/n), w = i/n
    const chip = .146 * Math.max(w ** 8, (1 - w) ** 8) * noise3(3.43 * q, 5.57 * y, seed + sign)
    return [sign * (span - chip), y, q]
  }))
  const [left, right] = side ? [end, open] : [open, end]
  const top = part.at(-1)[1], surface = (x, z) => point(x, top, z)
  const face = (x, y) => point(x, y, frieze), bedHoles = [], holes = []
  const middle = sign * span * .583
  recess(f, bedHoles, 'clamp', surface, clampShape(middle, .806, 1.83), up.clone().multiplyScalar(-.146))
  recess(f, bedHoles, 'dowel', surface, rectangle(middle, -.305, .319, .324), up.clone().multiplyScalar(-.246))
  const mount = side ? mortises(f, holes, face, [-span * .32,1.471], [-1,0], [0,1], f.v) : null
  const central = side ? -span + .422 : span - .386
  runnel(f, holes, face, f.v, samples(density(15,9,5), i => {
    const t = i / (density(15,9,5) - 1)
    return [central + .054 * Math.sin(4.2 * t + sign) + .022 * noise3(9*t, seed, 7), 2.076 - .796 * t]
  }), .033, .031)

  const body = f.add('entablature', limestone, c => {
    const space = pos => point(...pos)
    for (const [j, end] of [left, right].entries()) {
      const split = j === side, tone = split ? (side ? .759 : 1.144) : .955
      c.grid(end.map(row => row.map(pos =>
        shade(space(pos), tone * (.868 + .307 * noise3(6 * pos[2], 11.57 * pos[1], seed))))),
      { reverse: j === 1, flat: true })
    }
    const label = i => [left[i].at(-1), right[i].at(-1)]
    const faceRow = i => {
      const [a, b] = label(i), cols = density(25, 12, 4)
      // Test the section station itself. Interpolation from the back
      // edge can shift its last bit and admit wear into a bearing face.
      const seat = !i || i === first || i === last || i === part.length - 1 || part[i][0] === dentilBed
      return samples(cols + 1, j => {
        const x = mix(a[0], b[0], j/cols)
        const loss = j && j < cols ? .019 * (noise3(4.31*x, a[1] * 8.19, seed + 13) - .56) : 0
        return point(x, a[1], a[2] + (seat ? 0 : loss))
      })
    }
    let prev = faceRow(0)
    for (let i = 1; i < part.length; i++) {
      if (i > first && i < last) continue
      const next = faceRow(i)
      if (i !== last) c.grid([prev, next], { tone: part[i][0] > part[i-1][0] + .047 ? .73 : 1 })
      prev = next
    }
    const edge = end => end.slice(first, last + 1).map(row => row.at(-1).slice(0, 2))
    pierced(c, [...edge(left), ...edge(right).reverse()], face, f.v, holes, .868)
    const line = i => [space(left[i][0]), space(right[i][0])]
    c.grid(part.map((_, i) => line(i)), { reverse: true })
    c.grid(left[0].map((p, i) => [space(p), space(right[0][i])]))
    const rim = edge => edge.at(-1).map(([x,,z]) => [x,z])
    pierced(c, [...rim(left), ...rim(right).reverse()], surface, up, bedHoles)
  })
  f.fragment.breaks.push({ id: body.id, age: side ? 'old' : 'fresh', position: xyz(point(...open[last].at(-1))) })
  boss(f, face, f.v, side ? -.753 * span : middle, 1.714, .399, .327, .182)
  const plane = frame(point(0, 0, 0), f.u, up, f.v)
  for (let j = 0; j < count; j++) {
    const x = -span + (j + .5) * pitch
    if (sign * (x - broken(2.36, dentilBed)) < .71 * pitch || Math.abs(x) > span - .156) continue
    const w = .313 * pitch, k = random(seed + 11 * j)
    const y = k < .147 ? 2.267 : 2.185, reach = k < .147 ? .133 : .217
    ashlar(m, 'dentil', plane, box(x - w, x + w, y, 2.407), dentilBed, dentilBed + reach, {}, pale, .018)
  }
  mount?.(body)
}

export function buildEntablature(kind, points, o, heightAt) {
  const s = survey(kind, points, o, heightAt, entablatureLimits, 243)
  const span = s.length / 2, count = Math.round(s.length / .343), pitch = s.length / count
  const profile = section(s.density), phase = random(s.seed + 11)
  const split = (y, z) => span * .162 + .138 * (y - 1.63) + .079 * z +
    .397 * (noise3(3.62 * y, 2.14 * z, s.seed) - .5) + .151 * (noise3(8.7 * y, 11 * z, phase) - .5)
  const halves = [-1, 1].map(sign => {
    const broken = (y, z) => split(y, z) + sign * (.054 + .045 * noise3(9.4*y, 8.5*z, s.seed + sign))
    const probes = []
    for (let i = 0; i <= 5; i++) for (const z of [-.87, 0, .837])
      probes.push([mix(sign * (span - .168), broken(0, z) + sign * .17, i / 5), 0, z])
    const level = Math.max(...probes.map(([x,,z]) => {
      const p = s.at(x, z)
      return s.ground(p.x, p.z)
    }))
    return { sign, broken, probes, level }
  })
  // Preserve a common course datum across the crack even on crossfall.
  const bed = Math.min(...halves.map(h => h.level)) - .249
  for (const { sign, broken, probes, level } of halves)
    piece(settle(s, 0, 1, probes, level - bed), sign, profile, span, broken, pitch, count)
  return s.m.compile()
}
