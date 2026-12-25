// Carved leaves and mouldings of Gothic stonework: crockets, finials, profiles. They draw into a FacadeMesh.
import { Matrix4, Vector3 } from 'three'
import { Frame } from '../facade/mesh.js'

const tau = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t

/** Arc for a profile as [x, y] points, angles in degrees. */
export const bend = (x, y, r, from, to, n = Math.max(2, Math.ceil(Math.abs(to - from) / 15))) =>
  Array.from({ length: n + 1 }, (_, i) => { const a = lerp(from, to, i / n) * Math.PI / 180; return [x + r * Math.cos(a), y + r * Math.sin(a)] })

/** String course as [depth, height], from its foot up: hollow, fillet, roll, weathered top. `depth` is the reach, the roll lies at y = 0. */
export function stringProfile(depth = .16, { hollow = depth * .8, weather = depth * .9 } = {}) {
  const r = depth * .3, x = depth - r, a = x - r * .5
  return [[0, -r - hollow], ...bend(0, -r, 1, 270, 350, 6).map(([p, q]) => [p * a, -r + (q + r) * hollow]), [a, -r], ...bend(x, 0, r, 260, 420), [0, r * .87 + weather]]
}
/** Coping as [d, y] over a wall that reaches from d = -thickness to 0: drip, rolled nose, slopes and a roll on the ridge. */
export function copingProfile(thickness, height = .13, out = .05) {
  const r = height * .24, k = height * .2, l = -thickness - out + r, e = out - r
  return [[l, 0], [e - r * 1.4, 0], [e - r, r * .5], [e - r * .5, 0], ...bend(e, r, r, -90, 110), ...bend(-thickness / 2, height - k, k, 20, 160), ...bend(l, r, r, 70, 255)]
}

/** Label over an arch or gable as [offset, depth]: hollow on the side of the opening, roll in front, weathered back. `a` and `b` are its edges, `d0` the wall, `d1` its reach. */
export function labelProfile(a, b, d0, d1) {
  const w = b - a, h = d1 - d0, r = Math.min(w * .24, h * .3)
  return [[a, d0], [a, d0 + h * .22], ...bend(a, d1 - r, 1, -80, -8, 6).map(([x, y]) => [a + (x - a) * w * .3, d1 - r + (y - d1 + r) * h * .45]), ...bend(a + w * .5, d1 - r, r, 175, 20), [b - w * .1, d0 + h * .42], [b, d0 + h * .3], [b, d0]]
}

// Spine of a curled leaf: it leaves the stone at a low angle, leans out, rolls over and ends in a bud.
const SPINE = (() => {
  const n = 34, line = [[-.5, -.08, .5]]; let x = -.5, y = -.08
  for (let i = 1; i <= n; i++) { const u = i / n, a = .5 + 4.1 * u ** 1.9, l = 1.8 / n * (1 - .6 * u); x += Math.cos(a) * l; y += Math.sin(a) * l; line.push([x, y, a]) }
  const top = Math.max(...line.map(p => p[1])); return line.map(([p, q, a]) => [p / top * .92, q / top * .92, a])
})()
/** Rings of a leaf about one unit high. Local axes: x along the edge it grows from, y away from it, z across. */
export function leafRings(size = 1, { across = 22, lobes = 3, width = 1 } = {}) {
  const n = SPINE.length - 1
  return SPINE.map(([x, y, a], i) => {
    const u = i / n, end = Math.min(1, Math.max(0, (u - .8) / .12)), lobe = Math.abs(Math.sin(Math.PI * (u / .84) * lobes)) ** .55
    const leaf = (.2 + .36 * Math.sin(Math.PI * Math.min(1, u / .92) ** 1.05) ** .8) * (.58 + .42 * lobe), bud = .15 * Math.sqrt(Math.max(0, 1 - ((u - .9) / .1) ** 2))
    const W = Math.max(.012, lerp(leaf, bud, end)) * width, T = Math.max(.012, lerp(.15 - .07 * u, bud * .85, end)), flat = 1 - end, nx = Math.sin(a), ny = -Math.cos(a)
    return Array.from({ length: across }, (_, j) => {
      const b = -tau * j / across, t = Math.cos(b), s = Math.sin(b), rim = Math.sqrt(Math.max(0, 1 - t * t))
      // a raised midrib, side veins that run into the lobes, edges that turn up
      const vein = flat * (.05 * Math.exp(-((t / .16) ** 2)) + .022 * Math.cos(Math.PI * 2 * (u / .84 * lobes - Math.abs(t) * .9)) * (1 - Math.exp(-((t / .3) ** 2))) * rim)
      const h = Math.sign(s) * T * rim ** .8 * (s > 0 ? 1 : .7) + (s > 0 ? vein : -vein * .5) - flat * .13 * t * t
      return new Vector3((x + nx * h) * size, (y + ny * h) * size, t * W * size)
    })
  })
}
const carve = (mesh, rings, zone) => mesh.loft(rings, zone, { closed: true, crease: 75, caps: true })
export const crocketShape = (mesh, size, zone) => carve(mesh, leafRings(size), zone)

/** Curled leaves along a curve on a front. */
export function crockets(mesh, f, curve, { size = .2, pitch = size * 2.2, d = 0, zone = 'stone', skip = .5, from = 0, to = 1 } = {}) {
  const lengths = [0]; for (let i = 1; i < curve.length; i++) lengths.push(lengths[i - 1] + Math.hypot(curve[i][0] - curve[i - 1][0], curve[i][1] - curve[i - 1][1]))
  const L = lengths.at(-1), a = L * from + pitch * skip, n = Math.floor((L * to - a) / pitch) + 1
  for (let k = 0; k < n; k++) {
    const t = a + k * pitch, i = Math.max(1, lengths.findIndex(x => x >= t)), p = curve[i - 1], q = curve[i], u = (t - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1), angle = Math.atan2(q[1] - p[1], q[0] - p[0])
    const flip = q[0] < p[0] ? new Matrix4().makeRotationX(Math.PI) : new Matrix4()
    mesh.repeat('crocket' + size + zone, m => crocketShape(m, size, zone), f.matrix(lerp(p[0], q[0], u), lerp(p[1], q[1], u), d).multiply(new Matrix4().makeRotationZ(angle)).multiply(flip))
  }
}
/** Leaves around an upright axis; angle 0 points to +x. */
export function whorl(mesh, [x, y, z], r, size, count, zone, turn = 0, options) {
  const rings = leafRings(size, options)
  for (let i = 0; i < count; i++) { const a = turn + i * tau / count, g = new Frame([x, z], [x + Math.cos(a), z + Math.sin(a)], y); carve(mesh, rings.map(q => q.map(p => g.at(r + p.y, p.x, -p.z))), zone) }
}
/** Foliated finial: moulded neck, a broad whorl of curling leaves, a smaller one above and a bud. */
export function leafFinial(mesh, [x, y, z], h, zone = 'stone') {
  const k = h * .8, neck = [[.055, 0], [.062, .1], ...bend(.075, .165, .075, -80, 80, 8).map(([r, t]) => [r, .165 + (t - .165) * .55]), [.07, .222], [.058, .25], [.052, .42], [.05, .66], [.062, .72], [.088, .79], [.1, .85], [.088, .91], [.05, .965], [.018, .992], [0, 1]]
  mesh.lathe([x, y, z], neck.map(([r, t]) => [r * k, t * h]), zone, { sides: 20 })
  whorl(mesh, [x, y + h * .4, z], h * .02, h * .27, 4, zone); whorl(mesh, [x, y + h * .685, z], h * .015, h * .17, 4, zone, Math.PI / 4)
}
