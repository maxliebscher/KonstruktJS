import { moulding } from '../classical/moulding.js'
import { up, xyz, random } from '../crossings/geometry.js'
import { archFrame } from '../crossings/masonry.js'
import { noise3 } from '../ruin/index.js'
import { mortises } from './reuse.js'
import { boss, clampShape, heart, limestone, mix, pale, pierced, recess, rectangle, runnel, samples, settle, shade, survey } from './stone.js'

export const springerLimits = [4.5, 6.5]
const spring = 2.657, radius = 3.52, start = .612, depth = 1.043

function profile(f, raw) {
  // Retain every fillet and both ends of each curve at a distance.
  const path = [raw[0]]
  for (const step of raw.slice(1)) {
    const next = moulding(path.at(-1), step), stride = f.density(1, 2, 4)
    for (let i = stride; i < next.length - 1; i += stride) path.push(next[i])
    path.push(next.at(-1))
  }
  return path
}

function impost(f) {
  const { scale, point, seed, density } = f
  const p = profile(f, [[.142,0],[.203,.082],[.203,.502],[.165,.528],['reversa',.039,.724],
    [.039,.757],[0,.78],[0,2.033],[.075,2.057],['torus',.075,2.163,.057],
    [.094,2.191],['cove',.297,2.419],[.343,2.433],[.343,2.616],[.312,spring]])
  const ring = p.map(([r, h]) => {
    const a = 1.91 + r, d = depth + r
    const cut = j => .098 + .164 * noise3(h * 6.92, seed, j)
    return [[-a+cut(0),d],[a-cut(1),d],[a,d-cut(1)],[a,-d+cut(2)],
      [a-cut(2),-d],[-a+cut(3),-d],[-a,-d+cut(3)],[-a,d-cut(0)]].map(([x,z]) => [x - .5,z])
  })
  const front = (x, y) => point(x, y, depth), top = (x, z) => point(x, spring, z)
  const holes = [], table = []
  const mount = mortises(f, holes, front, [-.5, 1.507], [-1/scale, 0], [0,1/scale], f.v)
  const n = density(17, 8, 4)
  for (const sign of [-1, 1]) {
    const path = samples(n, i => {
      const t = i/(n-1)
      return [-.5 + sign * (1.312 + .056 * Math.sin(4 * t) + .043 * noise3(7*t, sign, seed)), 2.018 - 1.158 * t]
    })
    runnel(f, holes, front, f.v, path, .029, .028)
  }
  recess(f, table, 'dowel', top, rectangle(1.116, .532, .226, .239), up.clone().multiplyScalar(-.263))
  recess(f, table, 'clamp', top, clampShape(1.126, -.526, 1.16), up.clone().multiplyScalar(-.121))
  const part = f.add('impost', heart, c => {
    const bands = ring.map((r, i) => r.map(([x, z]) => point(x, p[i][1], z)))
    for (let j = 1; j < bands.length; j++) {
      const a = bands[j - 1], b = bands[j]
      const face = p[j][1] === 2.033
      for (let k = face ? 1 : 0; k < 8; k++) {
        const l = (k + 1) % 8
        c.grid([[a[k], a[l]], [b[k], b[l]]], { tone: k % 2 ? .867 : 1 })
      }
      if (face) {
        const outline = i => ring[i].slice(0,2).map(([x]) => [x,p[i][1]])
        pierced(c, [...outline(j-1), ...outline(j).reverse()], front, f.v, holes)
      }
    }
    pierced(c, ring.at(-1), top, up, table)
    pierced(c, ring[0], (x, z) => point(x,0,z), up.clone().negate(), [])
  })
  f.fragment.breaks.push({ id: part.id, age: 'old', position: xyz(top(...ring.at(-1)[0])) })
  for (const sign of [-1, 1]) boss(f, front, f.v, -.5 + 1.028 * sign, 1.137, .298, .257, .151)
  return { part, mount }
}

// The voussoirs follow a common intrados. Set the beds back only at
// the two exposed edges, keeping contact across the full central web.
function voussoir(f, arch, profile, a, b, last, support) {
  const { density, seed, point } = f
  const steps = density(8, 5, 2), n = density(22, 12, 6)
  const cut = (t, r, z, k) => {
    let q = mix(a, b, t)
    if (t === 1 && last) {
      const split = .141 * (noise3(r*2.39, z*3.47, seed) - .52) + .068 * (noise3(r*9.29, z*7.37, seed+19) - .5)
      q += split + .048 * Math.sin(2.83*r + z) - .036 * r
    } else if (!t || t === 1) {
      const bevel = Math.max(0, 1 - Math.min(k, 1-k) * 7.89)
      q += (t ? -1 : 1) * (.0021 + .0047 * noise3(r*4, z*6, seed)) * bevel
    }
    const p = arch.point(Math.PI - q, radius + r)
    return point(p.s, p.y, z)
  }
  const along = samples(steps + 1, i => i / steps)
  const section = t => profile.map(([d, r]) => samples(n + 1, i => {
    const z = mix(-1.093, d, i/n)
    return shade(cut(t, r, z, i/n), last && t === 1 ? .914 + .31 * noise3(12*r, 9*z, seed) :
      i === 0 || i === n ? .744 : 1)
  }))
  const A = section(0), B = section(1)
  const part = f.add(last ? 'broken-voussoir' : 'voussoir', last ? limestone : pale, c => {
    c.grid(A, { flat: true })
    c.grid(B, { reverse: true, flat: true })
    for (const k of [0, -1]) {
      const front = k === -1
      const skin = along.map((t, i) => profile.map(([d, r], j) => {
        if (i === 0 || i === steps) return (i ? B : A)[j].at(k)
        const z = front ? d : -1.093
        const loss = j && j < profile.length - 1 ? .024 * (noise3(5.1*r, (a + t) * 4, seed) - .39) : 0
        return shade(cut(t, r, z - loss, front ? 1 : 0), .969 - .163 * noise3(r, t, seed))
      }))
      for (let j = 1; j < profile.length; j++)
        c.grid(skin.map(row => [row[j - 1],row[j]]), { reverse: front })
      c.grid(along.map((t,i) => {
        if (i === 0 || i === steps) return (i ? B : A).at(k)
        const [d, r] = profile.at(k)
        return samples(n + 1, j => cut(t, r, mix(-1.093, d, j/n), j/n))
      }), { reverse: !front, tone: front ? 1 : .744 })
    }
  })
  f.fragment.bearings.push({ id: part.id, supportId: support.id, position: xyz(cut(0, 1.15, 0, .5)) })
  if (last) f.fragment.breaks.push({ id: part.id, age: 'fresh', position: xyz(B[profile.findIndex(([, r]) => r === 1.172)][n/2]) })
  return part
}

export function buildSpringer(kind, points, o, heightAt) {
  const s = survey(kind, points, o, heightAt, springerLimits, 69)
  const probes = []
  for (let i = -2; i <= 2; i++) for (const z of [-1.025, 0, 1.025]) probes.push([-.5 + .884 * i, 0, z])
  const f = settle(s, 0, s.length/5.4, probes, .313)
  const { part, mount } = impost(f)
  const arch = archFrame({ at: x => f.point(x,0,0), frame: () => ({ forward: f.u.clone() }) },
    start, start + radius * 2, spring, spring, radius)
  const p = profile(f, [[1.062,0],[1.116,.065],[1.116,.199],['torus',1.117,.343,.066],
    [1.052,.379],[1.052,.763],[1.119,.781],[1.119,1.172],[1.174,1.193],[1.174,1.627],
    [1.123,1.663],['reversa',1.277,1.89],[1.301,1.914],[1.301,2.044],[1.241,2.077],
    ['ovolo',1.31,2.245],[1.324,2.27],[1.324,2.375],[1.263,2.417]])
  const stop = .912 + .116 * random(s.seed + 8)
  let support = part
  for (let i = 0; i < 3; i++)
    support = voussoir(f, arch, p, i * .287, i === 2 ? stop : (i + 1) * .287, i === 2, support)
  mount?.(part)
  return f.m.compile()
}
