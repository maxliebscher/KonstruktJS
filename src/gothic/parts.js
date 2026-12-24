// Gothic parts for whole buildings: tracery windows, parapets, pinnacles, buttresses, portals, oriels. They draw into a FacadeMesh.
// Fronts are Frames: s from left to right seen from outside, y up, d out of the wall. Metres.
import { Matrix4, Vector3 } from 'three'
import { Frame } from '../facade/mesh.js'
import { arc, foil, ogeeArch, pointedArch, trefoilArch } from '../facade/arches.js'
import { openingOutline } from '../facade/ornament.js'
import { hoodMould } from '../facade/gothic.js'

const local = new Frame([0, 0], [1, 0])
const tau = Math.PI * 2, heads = { pointed: pointedArch, ogee: ogeeArch, trefoil: trefoilArch }
const lerp = (a, b, t) => a + (b - a) * t

/** Plans are listed so that every side looks outwards: south side first, west to east (z = south). */
export const rect = (x0, z0, x1, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]
/** Regular polygon, `half` across flats. Side 0 faces south, then anticlockwise seen from above (south-east, east, ...). */
export const ngon = (cx, cz, half, n = 8, turn = 0) => Array.from({ length: n }, (_, i) => {
  const a = Math.PI / 2 + Math.PI / n - i * tau / n + turn, r = half / Math.cos(Math.PI / n)
  return [cx + r * Math.cos(a), cz + r * Math.sin(a)]
})
export const sides = plan => plan.map((p, i) => new Frame(p, plan[(i + 1) % plan.length]))
/** The same plan moved outwards by d (mitred). */
export const offset = (plan, d) => plan.map((p, i) => {
  const n = plan.length, dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
  const u = dir(plan[(i + n - 1) % n], p), w = dir(p, plan[(i + 1) % n]), a = [-u[1], u[0]], b = [-w[1], w[0]], k = 1 + a[0] * b[0] + a[1] * b[1]
  return [p[0] + d * (a[0] + b[0]) / k, p[1] + d * (a[1] + b[1]) / k]
})

/** Side profile [[d, y], ...] pushed along the front from s0 to s1. */
export function prism(mesh, f, s0, s1, profile, zone = 'stone') {
  const p = f.at(s0, 0, 0), g = new Frame([p.x, p.z], [p.x - f.uz, p.z + f.ux], f.y)
  mesh.slab(g, profile, -(s1 - s0), 0, zone, { back: true })
}

/** Horizontal slab over a plan. `up` false turns it into a ceiling. */
export function floor(mesh, plan, y, zone, { up = true, holes = [] } = {}) {
  const v = o => o.map(([x, z]) => new Vector3(x, y, z)), turn = o => up ? v(o) : v([...o].reverse())
  mesh.polygon(turn(plan), zone, holes.map(turn))
}

/** Wall face with openings, each an openingOutline() description. */
export function wall(mesh, f, y0, y1, openings = [], { zone = 'stone', s0 = 0, s1 = f.length, reveal = .3, outline, d = 0, revealZone = zone } = {}) {
  mesh.face(f, outline ?? [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], zone, { d, holes: openings.map(o => openingOutline(o)), reveal, revealZone })
}

const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)
}
const toOutline = (p, o, closed = true) => { let best = Infinity; for (let i = 0; i < o.length - (closed ? 0 : 1); i++) best = Math.min(best, segDist(p, o[i], o[(i + 1) % o.length])); return best }
const headAt = (o, x) => {
  if (!heads[o.head]) return o.y + o.h
  const rise = o.rise ?? o.w * .87, pts = heads[o.head](o.w / 2, rise)
  for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const [a, b] = [pts[i - 1], pts[i]]; return o.y + o.h - rise + lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0] || 1)) }
  return o.y + o.h - rise
}

/**
 * Stone window grid for an opening: lights with cusped or plain heads, transoms and foils that fill the head.
 * `transoms` are heights above the sill as shares of the opening. `foils` is true, false or 'packed' for
 * a head filled with small foils. Glass goes to the zones `glass` and, seen from the room, `inside`.
 * Returns the lights as { col, row, cols, rows, s0, s1, y0, y1 } and the foils as [s, y, radius], ready for glaze().
 */
export function traceryWindow(mesh, f, o, { lights = 2, transoms = [], bar = Math.min(.16, o.w * .09), depth = .18, d = -.3, zone = 'stone', glass = 'glass', inside = null, light = 'trefoil', foils = true, bead = true } = {}) {
  const outline = openingOutline(o), pointed = !!heads[o.head], rise = pointed ? (o.rise ?? o.w * .87) : 0, spring = o.y + o.h - rise
  const lw = (o.w - bar * (lights + 1)) / lights, holes = [], arches = [], grid = []
  for (let i = 0; i < lights; i++) {
    const c = -o.w / 2 + bar + lw / 2 + i * (lw + bar), lr = Math.min(lw * (light === 'trefoil' ? 1 : .8), o.h * .3)
    // the light must stay clear of the main arch at both shoulders and at the crown
    let ls = pointed ? spring + rise * (lights > 2 ? .12 : 0) - lr * .35 : o.y + o.h - bar * .7 - lr
    if (pointed) for (const [x, y] of heads[light](lw / 2, lr)) ls = Math.min(ls, headAt(o, c + x) - bar * .75 - y)
    const cuts = [o.y + bar * .6, ...transoms.map(t => o.y + o.h * t), null]
    for (let k = 0; k < cuts.length - 1; k++) {
      const a = o.s + c - lw / 2, b = o.s + c + lw / 2, y0 = cuts[k] + (k ? bar * .4 : 0)
      grid.push({ col: i, row: k, cols: lights, rows: cuts.length - 1, s0: a, s1: b, y0, y1: cuts[k + 1] === null ? ls + lr : cuts[k + 1] - bar * .4 })
      if (cuts[k + 1] !== null) { holes.push([[a, y0], [b, y0], [b, cuts[k + 1] - bar * .4], [a, cuts[k + 1] - bar * .4]]); continue }
      const h = heads[light](lw / 2, lr).map(([x, y]) => [o.s + c + x, ls + y])
      arches.push(h); holes.push([[a, y0], [b, y0], ...[...h].reverse()])
    }
  }
  const eyes = []
  if (pointed && foils) {
    const tops = arches.map(a => Math.max(...a.map(p => p[1])))
    const place = (x, y0, y1) => {
      let best = null
      for (let k = 0; k <= 24; k++) {
        const p = [x, lerp(y0, y1, k / 24)], r = Math.min(toOutline(p, outline), ...arches.map(a => toOutline(p, a, false)), ...eyes.map(e => Math.hypot(p[0] - e[0], p[1] - e[1]) - e[2])) - bar * .55
        if (r > (best?.[2] ?? 0)) best = [...p, r]
      }
      if (best && best[2] > bar * .5) { eyes.push(best); holes.push(foil(best[0], best[1], best[2], { n: 5, lobe: .52 })) }
    }
    const crown = o.y + o.h
    if (foils === 'packed') {
      // largest free circle first, mirrored about the axis, until only slivers are left
      const base = Math.min(...arches.map(a => a[0][1])), nx = 9, ny = 16
      for (let round = 0; round < 7; round++) {
        let best = null
        for (let i = 0; i <= nx; i++) for (let k = 0; k <= ny; k++) {
          const dx = o.w / 2 * i / nx, p = [o.s + dx, lerp(base, crown, k / ny)]
          if (p[1] > headAt(o, dx) || arches.some(a => p[0] > a[0][0] && p[0] < a.at(-1)[0] && p[1] < a[0][1] + .02)) continue
          let r = Math.min(toOutline(p, outline), ...arches.map(a => toOutline(p, a, false)), ...eyes.map(e => Math.hypot(p[0] - e[0], p[1] - e[1]) - e[2])) - bar * .42
          if (dx > 0) r = Math.min(r, dx - bar * .25)
          if (arches.some(a => { const [l, q] = [a[0][0], a.at(-1)[0]]; if (p[0] < l || p[0] > q) return false; const j = a.findIndex(v => v[0] >= p[0]); return p[1] < a[Math.max(j, 0)][1] })) continue
          if (r > (best?.[2] ?? 0)) best = [...p, r, dx]
        }
        if (!best || best[2] < bar * .5) break
        for (const x of best[3] ? [o.s + best[3], o.s - best[3]] : [o.s]) { eyes.push([x, best[1], best[2]]); holes.push(foil(x, best[1], best[2], { n: 4, count: best[2] > bar * 1.6 ? 4 : 3, lobe: .54 })) }
      }
    } else if (lights === 2) place(o.s, spring - rise * .2, crown)
    else if (lights > 2) {
      for (let i = 1; i < lights; i++) place(o.s - o.w / 2 + bar / 2 + i * (lw + bar), Math.min(...tops) - .2, crown)
      place(o.s, Math.max(...tops), crown)
    }
  }
  mesh.slab(f, outline, d - depth, d, zone, { holes, back: true })
  if (bead) {
    const b = bar * .32
    for (const a of arches) mesh.strip(f, a, [[-b, d], [0, d + b], [b, d]], zone, { crease: 60 })
    for (const [x, y, r] of eyes) mesh.strip(f, arc(x, y, r + b, 0, tau, 18).slice(0, -1), [[-b, d], [0, d + b], [b, d]], zone, { closed: true, crease: 60 })
  }
  mesh.face(f, outline, glass, { d: d - depth * .5 })
  if (inside) mesh.polygon([...outline].reverse().map(([s, y]) => f.at(s, y, d - depth * .55)), inside)
  return { lights: grid, eyes }
}

/** Opening with its window, sill, moulded inner order and hood. */
export function window(mesh, f, o, { hood = true, sill = true, zone = 'stone', order = true, label = false, d = -.3, ...rest } = {}) {
  const grid = traceryWindow(mesh, f, o, { d, zone, ...rest })
  const k = Math.min(.16, o.w * .1)
  if (order) { const r = openingOutline(o); mesh.strip(f, [r[1], ...r.slice(2), r[0]].reverse(), [[-k * .7, d * .55], [-k * .7, d * .3], [0, 0], [k * .15, .012], [k * .3, 0]], zone, { caps: false, crease: 20 }) }
  if (hood && heads[o.head]) {
    hoodMould(mesh, f, o, { width: k * 1.1, depth: k, gap: k * .45, drop: k * 1.6, zone })
  } else if (label) labelMould(mesh, f, o, { zone })
  if (sill) prism(mesh, f, o.s - o.w / 2 - k, o.s + o.w / 2 + k, [[-.02, o.y - .16], [.05, o.y - .16], [.1, o.y - .08], [.1, o.y - .04], [-.02, o.y + .03]], zone)
  return grid
}

/** Square hood over a flat head, with short returns. */
export function labelMould(mesh, f, o, { zone = 'stone', width = .1, depth = .09, drop = .3 } = {}) {
  const a = o.s - o.w / 2 - width, b = o.s + o.w / 2 + width, t = o.y + o.h + width
  mesh.strip(f, [[a - .12, t - drop], [a, t - drop], [a, t], [b, t], [b, t - drop], [b + .12, t - drop]], [[-width / 2, 0], [-width / 2, depth * .5], [0, depth], [width / 2, depth * .8], [width / 2, 0]], zone)
}

/** Embattled parapet along a front: solid wall, coped merlons, optional string at its foot. */
export function battlement(mesh, f, s0, s1, y, { solid = .45, merlon = .55, width = .62, gap = .45, thickness = .32, d = 0, zone = 'stone', string = true, pierced = false } = {}) {
  const L = s1 - s0, n = Math.max(2, Math.round((L + gap) / (width + gap))), k = L / (n * width + (n - 1) * gap), w = width * k, g = gap * k, top = y + solid, cap = .09, out = .05
  const coping = (m, a, b, h) => prism(m, local, a, b, [[-thickness - out, h], [out, h], [out, h + cap * .4], [-thickness / 2, h + cap * 1.5], [-thickness - out, h + cap * .4]], zone)
  mesh.box(f, s0, s1, y, top, d - thickness, d, zone)
  if (string) mesh.run([f.at(s0, 0, d), f.at(s1, 0, d)].map(p => [p.x, p.z]), [[0, -.14], [.05, -.12], [.12, -.02], [.12, .04], [0, .1]], zone, { y: f.y + y })
  mesh.repeat(['merlon', w.toFixed(3), merlon, thickness, zone, pierced].join(), m => {
    const o = [[-w / 2, 0], [w / 2, 0], [w / 2, merlon - cap], [-w / 2, merlon - cap]]
    m.slab(local, o, -thickness, 0, zone, { back: true, holes: pierced ? [openingOutline({ s: 0, y: .06, w: w * .36, h: merlon * .66, head: 'pointed', n: 3 })] : [] })
    coping(m, -w / 2 - .03, w / 2 + .03, merlon - cap)
  }, f.matrix(s0 + w / 2, top, d))
  for (let i = 1; i < n; i++) {
    const s = s0 + w / 2 + i * (w + g)
    mesh.repeat(['merlon', w.toFixed(3), merlon, thickness, zone, pierced].join(), () => {}, f.matrix(s, top, d))
    mesh.repeat(['crenel', g.toFixed(3), thickness, zone].join(), m => coping(m, -g / 2, g / 2, 0), f.matrix(s - (w + g) / 2, top, d))
  }
}
/** Battlement around a closed plan, with one string all round. */
export function crown(mesh, plan, y, options = {}) {
  const { zone = 'stone', d = 0, profile = [[0, -.22], [.06, -.2], [.16, -.05], [.16, .03], [0, .12]] } = options, line = d ? offset(plan, d) : plan
  if (options.string !== false) mesh.run(line, profile, zone, { closed: true, y })
  for (const f of sides(line)) battlement(mesh, f, 0, f.length, y, { ...options, d: 0, string: false })
}
/** Moulding around a closed plan. */
export const band = (mesh, plan, y, { depth = .12, height = .26, zone = 'stone' } = {}) =>
  mesh.run(plan, [[0, 0], [depth * .35, height * .1], [depth * .4, height * .42], [depth, height * .62], [depth, height * .8], [0, height]], zone, { closed: true, y })
/** Chamfered base course around a plan. */
export const plinth = (mesh, plan, y, { depth = .16, height = .8, zone = 'stone', closed = true } = {}) =>
  mesh.run(plan, [[depth, 0], [depth, height * .8], [0, height]], zone, { closed, y })

/** Parapet that climbs a gable from (s0, y0) to (s1, y1), with upright merlons. */
export function rake(mesh, f, [s0, y0], [s1, y1], { solid = .3, merlon = .5, pitch = 1, share = .55, thickness = .3, d = 0, zone = 'stone', back = .4 } = {}) {
  const n = Math.max(1, Math.round(Math.abs(s1 - s0) / pitch)), at = t => [lerp(s0, s1, t), lerp(y0, y1, t)], top = []
  for (let i = 0; i < n; i++) {
    const a = at((i + (1 - share) / 2) / n), b = at((i + (1 + share) / 2) / n)
    top.push([a[0], a[1] + solid], [a[0], a[1] + solid + merlon], [b[0], b[1] + solid + merlon], [b[0], b[1] + solid])
  }
  const e = at(1), o = [[s0, y0 - back], [e[0], e[1] - back], [e[0], e[1] + solid], ...top.reverse(), [s0, y0 + solid]]
  mesh.slab(f, o, d - thickness, d, zone, { back: true })
  mesh.strip(f, [[s0, y0], [s1, y1]], [[-.12, d], [-.1, d + .06], [.02, d + .14], [.1, d + .12], [.1, d]], zone)
  for (let i = 0; i < top.length; i += 4) mesh.strip(f, [top[i + 2], top[i + 1]].sort((p, q) => p[0] - q[0]), [[-.05, d - thickness - .05], [-.05, d + .05], [.05, d + .05], [.09, d - thickness / 2], [.05, d - thickness - .05]], zone, { caps: true })
}

/** Leaf that grows out of an edge. Local axes: x along the edge, y away from it. */
function crocketShape(mesh, size, zone) {
  const path = [[-.35, 0, .2], [-.1, .42, .26], [.16, .72, .3], [.46, .86, .26], [.56, .62, .1]]
  const ring = path.map(([x, y, w], i) => {
    const t = [.12, .17, .2, .17, .06][i], q = path[Math.min(i + 1, 4)], p = path[Math.max(i - 1, 0)], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]
    return [[0, w * .55], [t, w], [t * .2, w * .25], [t * .2, -w * .25], [t, -w], [0, -w * .55], [-t, 0]].map(([o, z]) => new Vector3((x + n[0] * o) * size, (y + n[1] * o) * size, z * size))
  })
  mesh.loft(ring, zone, { closed: true, crease: 70, caps: true })
}
export function crockets(mesh, f, curve, { size = .2, pitch = size * 2.2, d = 0, zone = 'stone', skip = .5, from = 0, to = 1 } = {}) {
  const lengths = [0]; for (let i = 1; i < curve.length; i++) lengths.push(lengths[i - 1] + Math.hypot(curve[i][0] - curve[i - 1][0], curve[i][1] - curve[i - 1][1]))
  const L = lengths.at(-1), a = L * from + pitch * skip, n = Math.floor((L * to - a) / pitch) + 1
  for (let k = 0; k < n; k++) {
    const t = a + k * pitch, i = Math.max(1, lengths.findIndex(x => x >= t)), p = curve[i - 1], q = curve[i], u = (t - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1), angle = Math.atan2(q[1] - p[1], q[0] - p[0])
    const flip = q[0] < p[0] ? new Matrix4().makeScale(1, -1, -1) : new Matrix4()
    mesh.repeat('crocket' + size + zone, m => crocketShape(m, size, zone), f.matrix(lerp(p[0], q[0], u), lerp(p[1], q[1], u), d).multiply(new Matrix4().makeRotationZ(angle)).multiply(flip))
  }
}
/** Places crocket leaves around a vertical axis; angle 0 points to +x. */
function leaves(mesh, [x, y, z], r, size, count, zone, turn = 0) {
  for (let i = 0; i < count; i++) {
    const a = turn + i * tau / count, g = new Frame([x, z], [x + Math.cos(a), z + Math.sin(a)], y)
    crocketShape({ loft: (rings, zone_, o) => mesh.loft(rings.map(q => q.map(p => g.at(r + p.y, p.x, -p.z))), zone_, o) }, size, zone)
  }
}
/** Foliated finial: moulded stem, two whorls of curling leaves and a bud. */
export function leafFinial(mesh, [x, y, z], h, zone = 'stone') {
  mesh.lathe([x, y, z], [[.05, 0], [.065, .1], [.14, .15], [.15, .19], [.07, .24], [.06, .5], [.055, .7], [.1, .8], [.1, .88], [.03, .98], [0, 1]].map(([r, t]) => [r * h * .8, t * h]), zone, { sides: 8 })
  leaves(mesh, [x, y + h * .42, z], h * .03, h * .3, 4, zone); leaves(mesh, [x, y + h * .7, z], h * .025, h * .19, 4, zone, Math.PI / 4)
}

/** Square crocketed pinnacle with gablets, base at y = 0. Instanced; `turn` rotates it on plan. */
export function pinnacle(mesh, [x, y, z], { size = .6, shaft = 2, spire = 3, crocket = size * .26, rows = Math.round(spire / (crocket * 2.4)), turn = 0, zone = 'stone', panels = true, sides: count = 4 } = {}) {
  const key = ['pinnacle', size, shaft, spire, crocket, rows, zone, panels, count].join()
  mesh.repeat(key, m => {
    const half = size / 2, plan = count === 4 ? rect(-half, -half, half, half) : ngon(0, 0, half, count), R = half / Math.cos(Math.PI / count)
    const t = Math.PI / count, side = sides(plan)
    for (const f of side) {
      const w = f.length
      const hole = panels && shaft > size * 1.4 ? [openingOutline({ s: w / 2, y: shaft * .1, w: w * .5, h: shaft * .82, head: 'trefoil', n: 4 })] : []
      m.face(f, [[0, 0], [w, 0], [w, shaft], [0, shaft]], zone, { holes: hole, reveal: size * .08 })
      if (hole.length) m.face(f, hole[0], zone, { d: -size * .08 })
      const g = size * .75
      m.slab(f, [[-.04 * size, shaft], [w + .04 * size, shaft], [w / 2, shaft + g]], -size * .3, size * .08, zone)
      m.strip(f, [[-.1 * size, shaft - .06 * size], [w / 2, shaft + g], [w + .1 * size, shaft - .06 * size]], [[-.07 * size, 0], [-.05 * size, .14 * size], [.04 * size, .15 * size], [.05 * size, 0]], zone)
    }
    m.lathe([0, 0, 0], [[R * .92, shaft], [R * .8, shaft + size * .3], [R * .09, shaft + spire * .9], [R * .09, shaft + spire * .92]], zone, { sides: count, turn: t })
    for (let i = 0; i < count; i++) {
      const a = t + i * 2 * t, c = Math.sin(a), s = Math.cos(a), g = new Frame([0, 0], [c, s])
      for (let k = 0; k < rows; k++) {
        const u = (k + .8) / (rows + .7), r = lerp(R * .8, R * .09, u), h = lerp(shaft + size * .3, shaft + spire * .9, u), q = crocket * lerp(1.1, .75, u)
        const tmp = { loft: (rings, zone_, opt) => m.loft(rings.map(o => o.map(p => { return g.at(r + p.y, h + p.x, -p.z) })), zone_, opt) }
        crocketShape(tmp, q, zone)
      }
    }
    leafFinial(m, [0, shaft + spire * .86, 0], spire * .2, zone)
  }, new Matrix4().makeRotationY(turn).setPosition(x, y, z))
}

/** Stepped buttress. `stages` lists [top height, projection] from the ground up; weatherings slope to the next stage. */
export function buttress(mesh, f, s, width, y0, stages, { zone = 'stone', slope = 1.5, back = -.1, gablet = false, flat = false } = {}) {
  const o = [[back, y0]]
  stages.forEach(([y, d], i) => { o.push([d, i ? o.at(-1)[1] : y0]); o.at(-1)[1] = i ? stages[i - 1][0] + (stages[i - 1][1] - d) * slope : y0; o.push([d, y]) })
  const [y, d] = stages.at(-1); o.push([back, flat ? y : y + (d - back) * slope])
  prism(mesh, f, s - width / 2, s + width / 2, o, zone)
  stages.forEach(([h, p]) => prism(mesh, f, s - width / 2 - .04, s + width / 2 + .04, [[back, h - .14], [p + .02, h - .14], [p + .08, h - .04], [p + .08, h + .03], [back, h + .03]], zone))
  if (gablet) for (const [h, p] of stages.slice(0, -1)) {
    const g = f.out(p); mesh.slab(g, [[s - width / 2 - .05, h], [s + width / 2 + .05, h], [s, h + width * 1.1]], -.4, .06, zone); crockets(mesh, g, [[s - width / 2, h], [s, h + width * 1.1]], { size: .13, zone, d: -.05 }); crockets(mesh, g, [[s + width / 2, h], [s, h + width * 1.1]], { size: .13, zone, d: -.05 })
    const q = g.at(s, h + width * 1.05, -.05); leafFinial(mesh, [q.x, q.y, q.z], width * .7, zone)
  }
}

/** Row of tall blind panels with cusped heads between slim shafts. `loop` adds a slit in each panel. */
export function blindPanels(mesh, f, s0, s1, y0, y1, { count = 5, bar = .14, depth = .14, zone = 'stone', head = 'trefoil', loops = [], loop = null, field = zone, d = 0, glass = 'dark' } = {}) {
  const p = (s1 - s0) / count, w = p - bar, r = Math.min(w, (y1 - y0) * .4), holes = []
  for (let i = 0; i < count; i++) holes.push(openingOutline({ s: s0 + p * (i + .5), y: y0 + bar, w, h: y1 - y0 - bar * 2.2, head, rise: r, n: 5 }))
  mesh.slab(f, [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], d, d + depth, zone, { holes })
  if (loop) for (const i of loops) {
    const q = { s: s0 + p * (i + .5), y: loop.y, w: Math.min(loop.w, w * .8), h: loop.h, head: loop.head ?? 'pointed', n: 3 }
    mesh.face(f, openingOutline(q), glass, { d: d + .012 })
    mesh.strip(f, (o => [o[1], ...o.slice(2), o[0]].reverse())(openingOutline(q)), [[-.05, d], [-.04, d + .05], [.02, d + .05], [.03, d]], zone, { caps: false })
  }
}

/** Splayed portal: a pointed doorway set back through moulded orders with shafts. */
export function portal(mesh, f, o, { orders = 5, step = .28, depth = .3, zone = 'stone', shaft = .07 } = {}) {
  let k = { ...o }
  for (let i = 0; i < orders; i++) {
    const n = { ...k, w: k.w - 2 * step, h: k.h - step, rise: (k.rise ?? k.w * .87) - step }, d = -i * depth
    const lift = p => p.map(([s, y]) => [s, Math.max(y, o.y)])
    mesh.slab(f, lift(openingOutline({ ...k, y: k.y - .01, h: k.h + .01 })), d - depth, d - depth * .55, zone, { holes: [lift(openingOutline({ ...n, y: n.y, h: n.h }))] })
    mesh.loft(((r) => [...r.slice(1), r[0]].reverse().map(([s, y]) => [f.at(s, y, d - depth * .55), f.at(s, y, d)]))(openingOutline(k)), zone, { })
    const path = (r => [...r.slice(1), r[0]].reverse())(openingOutline({ ...k, w: k.w - step * .9, h: k.h - step * .45, rise: (k.rise ?? k.w * .87) - step * .45 }))
    mesh.strip(f, path, arc(0, 0, shaft, 0, Math.PI, 5).map(([a, b]) => [a, d - depth * .55 + b]).reverse(), zone, { caps: false, crease: 60 })
    k = n
  }
  return { ...k, d: -orders * depth }
}

/** Bay window on a polygonal plan with a corbelled foot. `plan` runs left to right, starting and ending on the wall. */
export function oriel(mesh, plan, y0, y1, { corbel = 1.2, windows = null, parapet = .7, zone = 'stone', reach = .15, crownOptions = {} } = {}) {
  const n = plan.length, a = plan[0], b = plan[n - 1], fs = plan.slice(0, -1).map((p, i) => new Frame(p, plan[i + 1]))
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  fs.forEach((f, i) => { const w = windows?.(i, f) ?? []; wall(mesh, f, y0, y1, w.map(q => q.o), { zone, reveal: .16 }); for (const q of w) window(mesh, f, q.o, { d: -.14, depth: .1, hood: false, sill: false, zone, ...q }) })
  mesh.run(plan, [[0, -.25], [.06, -.2], [.12, -.06], [.12, .05], [0, .12]], zone, { y: y0 })
  mesh.run(plan, [[0, -.1], [.05, -.06], [.12, .04], [.12, .1], [0, .18]], zone, { y: y1 })
  // foot: shrinks towards the wall in a hollow curve with ribs
  const steps = 9
  mesh.loft(plan.map(([x, z]) => Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps, k = lerp(reach, 1, 1 - Math.sqrt(Math.max(0, 1 - t * t))); return new Vector3(lerp(mid[0], x, k), y0 - corbel * (1 - t) - .2, lerp(mid[1], z, k)) })), zone, { crease: 30 })
  if (parapet) fs.forEach(f => battlement(mesh, f, 0, f.length, y1 + .05, { solid: parapet * .5, merlon: parapet * .5, width: .4, gap: .26, thickness: .16, string: false, zone, ...crownOptions }))
  floor(mesh, [...plan], y1 + .1, 'lead')
}

/** Ogee crocketed hood with finial over a pointed opening. */
export function ogeeHood(mesh, f, o, { grow = .35, lift = 2, width = .26, depth = .3, crocket = .34, finial = 1.7, d = 0, zone = 'stone', field = true } = {}) {
  const rise = (o.rise ?? o.w * .87), k = { ...o, head: 'ogee', w: o.w + 2 * grow, rise: rise + lift, h: o.h + lift }, spring = o.y + o.h - rise
  const curve = heads.ogee(k.w / 2, k.rise, { turn: .62 }).map(([x, y]) => [o.s + x, spring + y])
  mesh.strip(f, curve, [[-width / 2, d], [-width / 2, d + depth * .4], [-width * .1, d + depth], [width * .25, d + depth], [width / 2, d + depth * .7], [width / 2, d]], zone, { crease: 40 })
  if (field) mesh.slab(f, [...curve, ...pointedArch(o.w / 2, rise).map(([x, y]) => [o.s + x, spring + y]).reverse()], d, d + .06, zone)
  const half = curve.length >> 1
  crockets(mesh, f, curve.slice(0, half + 1), { size: crocket, d: d + depth * .5, zone, pitch: crocket * 1.8 })
  crockets(mesh, f, curve.slice(half).reverse(), { size: crocket, d: d + depth * .5, zone, pitch: crocket * 1.8 })
  const p = f.at(o.s, spring + k.rise - .1, d + depth * .5); leafFinial(mesh, [p.x, p.y, p.z], finial, zone)
  for (const s of [curve[0], curve.at(-1)]) { const q = f.at(s[0], s[1] - .35, d + .12); mesh.lathe([q.x, q.y, q.z], [[.02, 0], [.16, .1], [.2, .28], [.24, .34], [.24, .42], [0, .42]], zone, { sides: 8 }) }
}
