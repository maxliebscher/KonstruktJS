import { Box3, DoubleSide, Matrix3, Ray, Triangle, Vector3 } from 'three'
import { kinds } from 'konstruktjs'
import { example, modelOptions, terrain } from '../demo/catalog.js'
import { detailLevels } from '../src/structure.js'
import { recipe } from '../tools/measure-catalog.mjs'
import { triangles } from './catalog-geometry.js'

function members(model) {
  const ranges = new Map(), records = []
  function attach(name, start, count, record) {
    if (!count) return
    if (!ranges.has(name)) ranges.set(name, [])
    const batch = ranges.get(name)
    for (let i = start; i < start + count; i++) batch[i] = record
  }
  function recordFor(part) {
    const record = { part, box: new Box3(), edges: new Map(), area: 0, volume: 0, faces: 0, vertices: [], adjacent: [] }
    records.push(record)
    return record
  }
  for (const part of model.plan.parts) {
    const record = recordFor(part)
    attach(part.material, part.triangleStart, part.triangleCount, record)
    attach('endgrain', part.cutStart, part.cutCount, record)
  }
  // The clipped core is a solid. Only its separate leaf cards may have
  // exposed edges, even though they are one member in the planting plan.
  let leaves
  function lookup(mesh, face) {
    if (model.plan.kind === 'hedge' && mesh.name === 'leaves')
      return leaves ??= recordFor({ id: 'leaves', role: 'leaves' })
    if (model.plan.kind === 'hedge') return records[0]
    const range = ranges.get(mesh.name) ?? ranges.get(mesh.material.name)
    if (!range?.[face]) throw new Error(model.plan.kind + ' unassigned face ' + mesh.name + ' ' + face)
    return range[face]
  }
  return { records, lookup }
}

const stride = 0x4000000
function edge(edges, a, b) {
  const key = Math.min(a, b) * stride + Math.max(a, b)
  const balance = (edges.get(key) ?? 0) + (a < b ? 1 : -1)
  if (balance) edges.set(key, balance)
  else edges.delete(key)
}

// End grain and caps can be separate plan parts. Also match a long edge to
// the opposing run of shorter collinear edges on a subdivided tread.
function openings(records, points) {
  const pending = new Map(), from = new Map()
  for (const r of records) for (const [key, balance] of r.edges) {
    const lo = Math.floor(key / stride), hi = key % stride
    const [a, b] = balance > 0 ? [lo, hi] : [hi, lo]
    if (!pending.has(key)) pending.set(key, [])
    const list = pending.get(key)
    for (let n = 0; n < Math.abs(balance); n++) {
      if (list.length && list[0].a === b) list.pop()
      else list.push({ a, b, r })
    }
  }
  const remaining = new Set()
  for (const list of pending.values()) for (const e of list) {
    remaining.add(e)
    if (!from.has(e.a)) from.set(e.a, [])
    from.get(e.a).push(e)
  }
  const axis = new Vector3(), v = new Vector3()
  for (const e of remaining) {
    const start = points[e.b]
    const length = axis.subVectors(points[e.a], start).length()
    if (length === 0) continue
    axis.normalize()
    let node = e.b, distance = 0
    const path = []
    while (node !== e.a) {
      let next
      for (const segment of from.get(node) ?? []) {
        if (!remaining.has(segment)) continue
        const d = v.subVectors(points[segment.b], start).dot(axis)
        if (d <= distance || d > length + 2e-6 || v.addScaledVector(axis, -d).lengthSq() > 4e-12) continue
        next = segment
        distance = d
        break
      }
      if (!next) break
      node = next.b
      path.push(next)
    }
    if (node !== e.a) continue
    remaining.delete(e)
    for (const segment of path) remaining.delete(segment)
  }
  const open = new Map()
  for (const { r, a, b } of remaining) {
    if (!open.has(r)) open.set(r, { part: r.part, edges: 0, faces: r.faces, sheet: r.sheet, a: points[a], b: points[b] })
    open.get(r).edges++
  }
  return [...open.values()]
}

// A pair of overlapping bounding boxes is insufficient for a pitched rafter.
// Check the cut faces themselves, including flush end-to-side bearings.
function touches(a, b, points) {
  const ray = new Ray(), hit = new Vector3(), tri = new Triangle(), box = new Box3()
  function nearEdge(a, b, length) {
    return ray.distanceSqToSegment(a, b, hit) <= 1e-6 && ray.origin.distanceTo(hit) <= length + .001
  }
  function crosses(p, q) {
    const { min, max } = box
    if (p.x < min.x && q.x < min.x || p.x > max.x && q.x > max.x ||
        p.y < min.y && q.y < min.y || p.y > max.y && q.y > max.y ||
        p.z < min.z && q.z < min.z || p.z > max.z && q.z > max.z) return false
    if (tri.closestPointToPoint(p, hit).distanceToSquared(p) <= 1e-6) return true
    ray.origin.copy(p)
    const length = ray.direction.subVectors(q, p).length()
    ray.direction.normalize()
    if (ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit) && p.distanceTo(hit) <= length + .001) return true
    // Two flush, crossing rectangles need not contain any of each other's
    // vertices and a ray in the plane misses both triangles.
    return nearEdge(tri.a, tri.b, length) || nearEdge(tri.b, tri.c, length) || nearEdge(tri.c, tri.a, length)
  }
  function intersects(u, v) {
    const A = u.vertices, B = v.vertices
    for (let i = 0; i < A.length; i += 3) {
      tri.set(points[A[i]], points[A[i+1]], points[A[i+2]])
      box.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c).expandByScalar(.001)
      if (!box.intersectsBox(v.box)) continue
      for (let j = 0; j < B.length; j += 3) {
        const x = points[B[j]], y = points[B[j+1]], z = points[B[j+2]]
        if (crosses(x,y) || crosses(y,z) || crosses(z,x)) return true
      }
    }
    return false
  }
  return intersects(a, b) || intersects(b, a)
}

const roofFrame = /rafter|purlin|ridge-beam/
const deckFrame = /joist|bearer|floor-beam/
const beam = /beam|purlin|rafter|joist|bearer/
const roofSkin = /^(roof-(cover|plane|panel|course|slate|board|sheathing|tile)|ridge-cap|hip-cap|hip-trim)$/
const deckSkin = /^(deck-(board|plank)|floor-board|plank|landing-plank)$/

// Probe the upper envelope of all matching panels. Sampling just inside
// triangle corners also catches narrow projecting arrises on steep roofs.
function piercing(r, covers, points) {
  const ray = new Ray(new Vector3(), new Vector3(0,-1,0)), hit = new Vector3()
  const centre = new Vector3(), u = new Vector3(), v = new Vector3()
  let worst
  for (let i = 0; i < r.vertices.length; i += 3) {
    const [a,b,c] = r.vertices.slice(i,i+3).map(id => points[id])
    if (u.subVectors(b,a).cross(v.subVectors(c,a)).y <= 1e-10) continue
    centre.copy(a).add(b).add(c).multiplyScalar(1/3)
    for (const corner of [a,b,c,centre]) {
      const p = ray.origin.copy(corner).lerp(centre,.02)
      const y = p.y
      p.y += 10
      let level = -Infinity, other
      for (const s of covers) {
        const { min, max } = s.box
        if (p.x < min.x || p.z < min.z || p.x > max.x || p.z > max.z || max.y < level) continue
        const f = s.vertices
        for (let j = 0; j < f.length; j += 3)
          if (ray.intersectTriangle(points[f[j]], points[f[j+1]], points[f[j+2]], true, hit) && hit.y > level) {
            level = hit.y
            other = s.part
          }
      }
      if (other && y - level > (worst?.depth ?? .002))
        worst = { part: r.part, other, depth: y - level, point: p.clone().setY(y) }
    }
  }
  return worst
}

function frame(kind, records, points, report) {
  for (const r of records) {
    const { role } = r.part
    if (!beam.test(role)) continue
    const skin = roofFrame.test(role) ? roofSkin : deckFrame.test(role) ? deckSkin : null
    if (skin) {
      const { min, max } = r.box
      const covers = records.filter(s => skin.test(s.part.role) && s.box.max.y >= min.y - .002 &&
        s.box.min.x <= max.x && s.box.max.x >= min.x && s.box.min.z <= max.z && s.box.max.z >= min.z)
      if (covers.length) {
        const issue = piercing(r, covers, points)
        if (issue) report.piercing.push(issue)
      }
    }
    const bearings = r.adjacent.filter(s => !skin?.test(s.part.role) && !/peg|bolt|nail|spike/.test(s.part.role))
    // A ridge connection alone leaves the entire gazebo roof in mid-air.
    // Verify the actual load path at both ends where the plan names it.
    const needs = kind === 'gazebo' && role === 'rafter' ? ['eave-beam', 'roof-hub']
      : kind === 'shelter' && role === 'rafter' ? ['eave-beam', 'ridge-beam']
      : kind === 'pavilion' && role === 'joist' ? ['cross-bearer', 'cross-bearer'] : [null]
    for (const need of needs) {
      const i = bearings.findIndex(s => (!need || s.part.role === need) && touches(r, s, points))
      if (i < 0) report.unsupported.push({ part: r.part, need })
      else bearings.splice(i, 1)
    }
  }
}

// Exact repeated triangles are checked separately, including tiny hardware.
// For larger patches clip coplanar faces against one another. A joint buried
// in a post must not count as a visible overlap.
function flicker(records, points, ground) {
  const planes = new Map(), issues = []
  const n = new Vector3(), v = new Vector3(), w = new Vector3()
  const quantize = x => Math.round(x * 1e4)
  for (const r of records) for (let i = 0; i < r.vertices.length; i += 3) {
    const a = points[r.vertices[i]], b = points[r.vertices[i+1]], c = points[r.vertices[i+2]]
    n.subVectors(b,a).cross(v.subVectors(c,a))
    if (n.lengthSq() < 4e-8) continue
    n.normalize()
    const key = [quantize(n.x), quantize(n.y), quantize(n.z), quantize(n.dot(a))].join('/')
    let plane = planes.get(key)
    if (!plane) {
      plane = { normal: n.clone(), axis: Math.abs(n.x) < .7 ? 'x' : 'z', faces: [] }
      planes.set(key, plane)
    }
    const d = plane.axis
    plane.faces.push({ r, a, b, c, lo: Math.min(a[d], b[d], c[d]), hi: Math.max(a[d], b[d], c[d]) })
  }
  const ray = new Ray(), hit = new Vector3()
  function exposed(p, normal) {
    if (p.y < ground(p.x, p.z) - .002) return false
    ray.origin.copy(p).addScaledVector(normal, .00001)
    ray.direction.copy(normal)
    for (const r of records) {
      if (!ray.intersectsBox(r.box)) continue
      const f = r.vertices
      for (let i = 0; i < f.length; i += 3) {
        if (ray.intersectTriangle(points[f[i]], points[f[i+1]], points[f[i+2]], false, hit)) return false
      }
    }
    return true
  }
  function overlap(a, b, normal) {
    let polygon = [a.a, a.b, a.c]
    if (polygon.some(p => Math.abs(v.subVectors(p, b.a).dot(normal)) > 1e-6)) return
    const boundary = [b.a,b.b,b.c]
    if (boundary.some(p => Math.abs(v.subVectors(p, a.a).dot(normal)) > 1e-6)) return
    for (let k = 0; k < 3; k++) {
      const origin = boundary[k]
      const inward = w.crossVectors(normal, v.subVectors(boundary[(k+1)%3],origin))
      const distance = p => v.subVectors(p, origin).dot(inward)
      const clipped = []
      let prev = polygon.at(-1), before = distance(prev)
      for (const p of polygon) {
        const after = distance(p)
        if (before * after < 0) clipped.push(prev.clone().lerp(p, before / (before - after)))
        if (after >= 0) clipped.push(p)
        prev = p
        before = after
      }
      if (clipped.length < 3) return
      polygon = clipped
    }
    const point = new Vector3()
    for (const p of polygon) point.add(p)
    point.multiplyScalar(1 / polygon.length)
    let area = 0
    for (let i = 1; i < polygon.length - 1; i++)
      area += v.subVectors(polygon[i], polygon[0]).cross(w.subVectors(polygon[i+1], polygon[0])).length() / 2
    if (area > .0001 && exposed(point, normal))
      issues.push({ part: a.r.part, other: b.r.part, point, area, normal })
  }
  for (const { faces, normal } of planes.values()) {
    if (faces.length < 2) continue
    faces.sort((a,b) => a.lo - b.lo)
    for (let i = 0; i < faces.length; i++) {
      const a = faces[i]
      for (let j = i + 1; j < faces.length && faces[j].lo < a.hi - 1e-6; j++) {
        const b = faces[j]
        if (a.r !== b.r && a.r.box.intersectsBox(b.r.box)) overlap(a,b,normal)
      }
    }
  }
  return issues
}

function gaps(records, ground, report) {
  const tolerance = .002
  const sorted = [...records].sort((a,b) => a.box.min.x - b.box.min.x)
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i], box = a.box.clone().expandByScalar(tolerance)
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j]
      if (b.box.min.x > box.max.x) break
      if (!box.intersectsBox(b.box)) continue
      a.adjacent.push(b)
      b.adjacent.push(a)
    }
  }
  const seen = new Set()
  for (const r of records) {
    if (seen.has(r)) continue
    const queue = [r]
    seen.add(r)
    let seated = false
    for (const a of queue) {
      const { min, max } = a.box
      for (const x of [min.x, (min.x + max.x) / 2, max.x])
        for (const z of [min.z, (min.z + max.z) / 2, max.z])
          if (min.y <= ground(x,z) + tolerance) seated = true
      for (const b of a.adjacent) if (!seen.has(b)) { seen.add(b); queue.push(b) }
    }
    if (!seated) report.floating.push({ part: r.part, count: queue.length })
  }
}

// Work with the final floats and material-local ranges, including end grain.
// Quantize only the weld keys. No geometric predicate uses rounded vertices.
export function investigate(model, ground) {
  const { records, lookup } = members(model)
  const report = { collapsed: [], normals: [], winding: [], reversed: [], open: [], duplicates: [], floating: [],
    unsupported: [], piercing: [] }
  const vertices = new Map(), points = [], faces = new Map()
  function id(p) {
    const key = Math.round(p.x * 1e6) + ',' + Math.round(p.y * 1e6) + ',' + Math.round(p.z * 1e6)
    if (!vertices.has(key)) {
      vertices.set(key, vertices.size)
      points.push(p.clone())
    }
    return vertices.get(key)
  }
  const n = new Vector3(), tmp = new Vector3(), cross = new Vector3(), transform = new Matrix3()
  let previous
  triangles(model.group, (a, b, c, mesh, face) => {
    const r = lookup(mesh, face)
    const { part, edges, box } = r
    box.expandByPoint(a).expandByPoint(b).expandByPoint(c)
    r.sheet = mesh.material.side === DoubleSide
    const g = mesh.geometry
    if (mesh !== previous) {
      transform.getNormalMatrix(mesh.matrixWorld)
      previous = mesh
    }
    cross.subVectors(b, a).cross(tmp.subVectors(c, a))
    const area = cross.length() / 2
    if (!(area >= 1e-12)) report.collapsed.push({ part, face, area })
    n.set(0,0,0)
    for (let i = face * 3; i < face * 3 + 3; i++)
      n.add(tmp.fromBufferAttribute(g.attributes.normal, g.index?.array[i] ?? i))
    n.applyNormalMatrix(transform)
    if (cross.dot(n) < -area * .001) report.normals.push({ part, face, area })
    r.area += area
    r.volume += a.dot(cross) / 6
    r.faces++
    const i = id(a), j = id(b), k = id(c)
    r.vertices.push(i, j, k)
    edge(edges, i, j)
    edge(edges, j, k)
    edge(edges, k, i)
    const key = i < j && i < k ? i + '/' + j + '/' + k :
      j < k ? j + '/' + k + '/' + i : k + '/' + i + '/' + j
    if (faces.has(key)) report.duplicates.push({ part, other: faces.get(key), face, area })
    else faces.set(key, part)
  })
  for (const r of records) {
    if (!r.faces) throw new Error(model.plan.kind + ' missing faces ' + r.part.id)
    for (const balance of r.edges.values()) if (Math.abs(balance) > 1) {
      report.winding.push({ part: r.part })
      break
    }
    if (!r.edges.size && r.volume < -1e-9) report.reversed.push({ part: r.part, volume: r.volume })
  }
  report.open = openings(records, points)
  gaps(records, ground, report)
  frame(model.plan.kind, records, points, report)
  report.overlap = flicker(records, points, ground)
  return report
}

export function inspectExample(kind, detail, preset) {
  const model = recipe(kind, detail, preset)()
  try {
    const e = example(kind, preset)
    return investigate(model, terrain(e.slope, kind, e.points, modelOptions(e)))
  } finally { model.dispose() }
}

if (import.meta.main) {
  const selected = process.argv.slice(2)
  for (const kind of selected.length ? selected : kinds) {
    for (const detail of detailLevels(kind)) {
      const report = inspectExample(kind, detail)
      for (const [type, issues] of Object.entries(report)) if (issues.length) {
        const roles = new Map()
        for (const { part, other } of issues) {
          const key = part.role + (other ? '/' + other.role : '')
          roles.set(key, (roles.get(key) ?? 0) + 1)
        }
        console.log(kind, detail, type, issues.length, [...roles].map(([r,n]) => r + '=' + n).join(' '))
      }
    }
  }
}
