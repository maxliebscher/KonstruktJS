import { ShapeUtils, Vector2 } from 'three'
import { Assembly, random, up, vec, xyz } from '../crossings/geometry.js'
import { axes } from '../river/parts.js'
import { noise3 } from '../ruin/index.js'

export const limestone = 0xcebd9f, pale = 0xddccab, heart = 0xb9a68c
export const mix = (a, b, t) => a + (b - a) * t
export const samples = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
export const shade = (p, value) => { p.tone = value; return p }

export function survey(kind, points, o, heightAt, limits, seed) {
  const f = axes(points, limits), detail = o.detail ?? 'full', reuse = o.reuse ?? 'none'
  if (!['none', 'sockets', 'platform', 'leanTo'].includes(reuse)) throw new RangeError('Choose none, sockets, platform or leanTo.')
  const fragment = { reuse, blocks: [], breaks: [], holes: [], sockets: [], bearings: [] }
  const m = new Assembly({ kind, anchors: points, seed: o.seed ?? seed, detail, closed: false,
    axisLength: f.length, parts: [], connectors: [], footings: [], surfaces: [], fragment })
  return { ...f, m, fragment, seed: m.plan.seed, ground: heightAt ?? (() => 0),
    density: (full, medium, low) => detail === 'full' ? full : detail === 'medium' ? medium : low }
}

// Tilt round the transverse axis. Probe the actual rim before sinking it.
// All resolutions use the same witness points, including on a slope.
export function settle(s, tilt, scale, probes, burial, along = 0, across = 0) {
  const { ground, u, v, m, seed } = s, a = tilt * Math.PI / 180
  const x = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, -Math.sin(a))
  const y = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a))
  const origin = s.at(along, across, 0)
  const point = (i, j, k) => origin.clone().addScaledVector(x, i * scale)
    .addScaledVector(y, j * scale).addScaledVector(v, k * scale)
  const witnesses = probes.map(([x, y, z, role]) => {
    const toe = point(x, y, z)
    return { toe, role, surface: ground(toe.x, toe.z) }
  })
  origin.y = Math.max(...witnesses.map(w => w.surface - w.toe.y)) - burial
  const contacts = []
  for (const { toe, surface, role } of witnesses) {
    toe.y += origin.y
    if (surface > toe.y + .0001) contacts.push({ position: xyz(toe.clone().setY(surface)), toe: xyz(toe),
      embed: surface - toe.y, role })
  }
  const block = { origin: xyz(origin), axis: xyz(y), tilt, contacts }
  // Shade from a small local lattice. Only the witness points above and
  // the platform feet need exact samples of a potentially expensive site.
  const table = new Map()
  function sample(i, k) {
    const key = i * 65536 + k
    if (!table.has(key)) table.set(key, ground(origin.x + i / 3, origin.z + k / 3))
    return table.get(key)
  }
  function stainHeight(x, z) {
    const a = 3 * (x - origin.x), b = 3 * (z - origin.z), i = Math.floor(a), k = Math.floor(b)
    return mix(mix(sample(i, k), sample(i + 1, k), a - i), mix(sample(i, k + 1), sample(i + 1, k + 1), a - i), b - k)
  }
  s.fragment.blocks.push(block)
  function add(role, color, build, data = {}) {
    const p = m.add(role, 'stone', color, { center: xyz(origin), ...data }, batch =>
      build(cutter(batch, origin, stainHeight, seed)))
    block.id ??= p.id
    for (const hit of contacts) if (!hit.id && (!hit.role || hit.role === role)) {
      hit.id = p.id
      m.plan.footings.push({ id: p.id, position: hit.position, embed: hit.embed })
    }
    return p
  }
  return { ...s, point, x, y, z: v, origin, scale, block, add }
}

// Adjacent grids share their boundary positions. A crease starts a new
// grid, while the two UV copies at a turned seam share the same normal.
function cutter(batch, origin, ground, seed) {
  const phase = random(seed) * 35, normal = vec(), edge = vec()
  function vertex(p, n, u, v, tone = 1) {
    const x = p.x - origin.x, z = p.z - origin.z, y = p.y - origin.y
    const base = noise3(x * 1.24, y * 1.53 + phase, z * 1.38)
    const crust = noise3(x * 7.7 + phase, y * 6.1, z * 8.6)
    const run = noise3(x * 6.4 + phase + .34 * base, y * .43, z * 6.4 + .29 * base)
    const streak = Math.max(0, (run - .54) * 1.8) * (1 - Math.abs(n.y)) * (.44 + .55 * crust)
    const contact = 1 - Math.min(1, Math.max(0, (p.y - ground(p.x, p.z) + .11 * (crust - .56)) / .36))
    const dirt = Math.max(contact * .89, streak * .726)
    const k = batch.vertex(p, n, u, v, tone * (p.tone ?? 1) * (.8 + .29 * base + .13 * crust) *
      (1 - .45 * dirt) * (.93 + .07 * n.y))
    batch.colors[k * 3] *= 1 - .18 * dirt
    batch.colors[k * 3 + 2] *= 1 - .15 * dirt + .06 * base
    return k
  }
  // Project onto the broadest face of a metre cube. A vein can turn
  // through more than 180 degrees. Distances accumulated along the rows
  // would shear its grain wherever the fingers have different lengths.
  function plane(n) {
    const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z)
    return x > Math.max(y, z) ? 0 : y >= Math.max(x, z) ? 1 : 2
  }
  function mapped(p, n, face, tone) {
    const u = face === 0 ? 'z' : 'x', v = face === 1 ? 'z' : 'y'
    return vertex(p, n, p[u] - origin[u], p[v] - origin[v], tone)
  }
  function triangle(a, b, c, hint, tone = 1) {
    normal.subVectors(b, a).cross(edge.subVectors(c, a))
    if (normal.lengthSq() < 1e-19) return
    normal.normalize()
    if (hint && normal.dot(hint) < 0) { const t = b; b = c; c = t; normal.negate() }
    const face = plane(normal)
    for (const p of [a, b, c]) batch.indices.push(mapped(p, normal, face, tone))
  }
  function grid(rows, { reverse = false, loop = false, flat = false, tone = 1 } = {}) {
    const cols = rows[0].length, w = cols + Number(loop), count = w * rows.length
    const at = i => rows[Math.floor(i / w)][i % w % cols]
    const normals = flat ? null : samples(count, () => vec(0, 0, 0))
    const tris = []
    function face(i, j, k) {
      if (reverse) { const t = j; j = k; k = t }
      const a = at(i), b = at(j), c = at(k)
      if (flat) { triangle(a, b, c, null, tone); return }
      normal.subVectors(b, a).cross(edge.subVectors(c, a))
      if (normal.lengthSq() < 1e-19) return
      normal.normalize()
      for (const q of [i, j, k]) normals[q].add(normal)
      tris.push(i, j, k)
    }
    for (let j = 1; j < rows.length; j++) for (let i = (j - 1) * w; i < j * w - 1; i++) {
      face(i, i + 1, i + 1 + w)
      face(i, i + 1 + w, i + w)
    }
    if (flat) return
    if (loop) for (let i = 0; i < count; i += w) {
      normals[i].add(normals[i + cols])
      normals[i + cols].copy(normals[i])
    }
    for (const n of normals) n.normalize()
    // Share vertices inside each chart. Copies on a seam have the same
    // normal, colour and contact stain on both sides.
    const slots = new Int32Array(3 * count).fill(-1)
    function index(i, face) {
      const key = 3 * i + face
      if (slots[key] < 0) slots[key] = mapped(at(i), normals[i], face, tone)
      return slots[key]
    }
    for (let i = 0; i < tris.length; i += 3) {
      const a = tris[i], b = tris[i + 1], c = tris[i + 2]
      normal.subVectors(at(b), at(a)).cross(edge.subVectors(at(c), at(a)))
      if (normal.dot(normals[a]) + normal.dot(normals[b]) + normal.dot(normals[c]) <= 0)
        triangle(at(a), at(b), at(c), null, tone)
      else {
        const f = plane(normal)
        batch.indices.push(index(a, f), index(b, f), index(c, f))
      }
    }
  }
  return { grid, triangle }
}

// A planar bearing face with open mortises. Each mouth uses exactly the
// vertices of the hole cut from the face. The inside has four walls and a bed.
export function pierced(cut, outline, map, normal, holes, tone = 1) {
  const rings = [outline, ...holes.map(h => h.rim)]
  const loops = rings.map(r => r.map(([x, y]) => new Vector2(x, y)))
  const points = rings.flat().map(p => map(...p))
  for (const [a, b, c] of ShapeUtils.triangulateShape(loops[0], loops.slice(1)))
    cut.triangle(points[a], points[b], points[c], normal, tone)
  for (const h of holes) {
    if (h.carve) { h.carve(cut); continue }
    const mouth = h.rim.map(p => map(...p))
    const bottom = mouth.map(p => shade(p.clone().add(h.into), .44))
    const winding = mouth.reduce((n, p, i) => n.add(p.clone().sub(mouth[0]).cross(
      mouth[(i + 1) % mouth.length].clone().sub(mouth[0]))), vec())
    const side = Math.sign(winding.dot(normal))
    for (let i = 0; i < mouth.length; i++) {
      const j = (i + 1) % mouth.length
      const dir = mouth[j].clone().sub(mouth[i]).cross(h.into).multiplyScalar(side)
      cut.triangle(mouth[i], bottom[i], bottom[j], dir, .68)
      cut.triangle(mouth[i], bottom[j], mouth[j], dir, .68)
    }
    const cap = h.rim.map(([u, v]) => new Vector2(u, v))
    for (const [a, b, d] of ShapeUtils.triangulateShape(cap, []))
      cut.triangle(bottom[a], bottom[b], bottom[d], normal, .42)
  }
}

export function recess(f, holes, kind, map, rim, into) {
  const mouth = rim.map(p => map(...p))
  const data = { kind, mouth: mouth.map(xyz), bed: mouth.map(p => xyz(p.clone().add(into))) }
  holes.push({ rim, into })
  f.fragment.holes.push(data)
  return data
}

// Truncated stone left for a lifting sling, including the bruise at its base.
export function boss(f, map, normal, x, y, width, height, reach) {
  const shape = [[-1,-.56],[-.81,-1],[.73,-1],[1,-.73],[1,.52],[.69,1],[-.7,1],[-1,.81]]
  const dir = map(x + .1, y).sub(map(x, y)).cross(map(x, y + .1).sub(map(x, y)))
  const reverse = dir.dot(normal) < 0
  f.add('lifting-boss', limestone, c => {
    const rings = [[1,0,.68],[.96,.21,.76],[.842,.91,.93],[.691,1,1]].map(([k, d, tone]) =>
      shape.map(([u, v], i) => shade(map(x + u * width * k / 2, y + v * height * k / 2)
        .addScaledVector(normal, d * reach * (.956 + .044 * random(f.seed + i * 31))), tone)))
    for (let j = 1; j < rings.length; j++)
      c.grid([rings[j - 1], rings[j]], { loop: true, flat: true, reverse })
    const center = map(x, y).addScaledVector(normal, reach)
    for (const [i, p] of rings[3].entries()) c.triangle(center, p, rings[3][(i + 1) % shape.length], normal, .923)
  })
}

// Water follows the fall of the stone. The dark bed and worn lips are
// part of the cut into the face and share the boundary with the bearing table.
export function runnel(f, holes, map, normal, path, width, depth) {
  const count = path.length - 1
  const side = (i, sign) => {
    const p = path[i], q = path[Math.min(i + 1, count)], a = path[Math.max(0, i - 1)]
    const dx = q[0] - a[0], dy = q[1] - a[1]
    const w = sign * width * (.94 - .81 * i / count) * (.77 + .26 * random(f.seed + i)) / Math.hypot(dx, dy)
    return [p[0] - dy * w, p[1] + dx * w]
  }
  const left = path.map((p, i) => side(i, -1)), right = path.map((p, i) => side(i, 1))
  const rim = [...left, ...[...right].reverse()]
  holes.push({ rim, carve(c) {
    const rows = path.map((p, i) => {
      const t = i / count, d = depth * (1 - .936 * t) * (i ? 1 : .18)
      return [shade(map(...left[i]), .8), shade(map(...p).addScaledVector(normal, -d), .364 + .33 * t),
        shade(map(...right[i]), .813)]
    })
    for (let j = 1; j <= count; j++) for (let i = 0; i < 2; i++) {
      const a = rows[j - 1], b = rows[j]
      c.triangle(a[i], a[i + 1], b[i], normal)
      c.triangle(a[i + 1], b[i + 1], b[i], normal)
    }
    for (const i of [0, count]) c.triangle(...rows[i], map(...path[i ? i - 1 : 1]).sub(map(...path[i])))
  } })
}

// Lead beds for a double-ended iron cramp.
export function clampShape(x, y, scale = 1) {
  return [[-.25,-.091],[-.166,-.089],[-.166,-.032],[.158,-.032],[.158,-.087],[.25,-.091],
    [.25,.091],[.158,.085],[.158,.032],[-.166,.032],[-.166,.089],[-.25,.091]]
    .map(([u, v]) => [x + u * scale, y + v * scale])
}

export const rectangle = (x, y, w, h) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2],
  [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]]
