import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Ray, DoubleSide, Line3, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { Sitework, timberLadder, timberScaffold } from '../src/site/index.js'

const V = p => new Vector3(...p)
const down = new Vector3(0, -1, 0)
const distance = (p, line) => line.closestPointToPoint(p, true, new Vector3()).distanceTo(p)
const mesh = geometry => new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }))

// Inspect the same cuts that go into the buffers, independently of the walk data.
class Cuts extends Sitework {
  poles = []
  boards = []
  pole(material, a, b, r, ...rest) {
    if (material === 'pole') this.poles.push({ line: new Line3(V(a), V(b)), r })
    return super.pole(material, a, b, r, ...rest)
  }
  slab(material, points, depth, options) {
    if (material === 'plank') this.boards.push(points.map(p => V(p).add(V(depth))))
    return super.slab(material, points, depth, options)
  }
}

for (const form of ['straight', 'corner', 'tower']) {
  test(form + ' standards stand, rails and braces meet posts, putlogs bear twice and boards span two bearings', () => {
    const s = new Cuts({ lashings: false })
    timberScaffold(s, { form, bays: 6, lifts: 2, ladderBays: [2, 3], irregularity: 1, putlogHoles: true })
    const posts = s.poles.filter(({ r }) => r > 0.058)
    assert.equal(posts.length, form === 'tower' ? 12 : 14)
    for (const { line } of posts) assert.equal(line.start.y, 0)
    const ledgers = s.poles.filter(({ r }) => r === 0.055)
    const bearings = []
    for (const { line, r } of s.poles) {
      if (r > 0.058 || r === 0.039) continue
      const isPutlog = r === 0.045 && ledgers.some(l => Math.abs(l.line.start.y + 0.1 - line.start.y) < 1e-6)
      const supports = isPutlog ? ledgers : posts
      // Sample at most 5 mm apart, including the first and last cut.
      const contacts = new Set()
      const steps = Math.ceil(line.distance() / 0.005)
      for (let k = 0; k <= steps; k++) {
        const p = line.at(k / steps, new Vector3())
        for (const support of supports) if (distance(p, support.line) <= r + support.r + 0.0001) contacts.add(support)
      }
      assert.ok(contacts.size >= 2, JSON.stringify(line))
      if (isPutlog) bearings.push(line)
    }
    for (const points of s.boards) {
      const centre = new Line3(points[0].clone().lerp(points[3], 0.5), points[1].clone().lerp(points[2], 0.5))
      const under = bearings.filter(line => {
        // Find the actual crossing in plan, also for oblique putlogs.
        const n = centre.delta(new Vector3()).cross(down).normalize()
        const h = n.dot(line.delta(new Vector3()))
        if (Math.abs(h) < 1e-6) return false
        const u = n.dot(centre.start.clone().sub(line.start)) / h
        return u >= 0 && u <= 1 && Math.abs(distance(line.at(u, new Vector3()), centre) - 0.045) < 1e-6
      })
      assert.ok(under.length >= 2, JSON.stringify(points))
    }
  })

  test(form + ' ladder feet land and stiles pass through open deck cuts in both details', () => {
    let full
    for (const detail of ['full', 'low']) {
      const s = new Sitework({ lashings: false })
      const data = timberScaffold(s, { form, detail, bays: 6, ladderBays: [0, 2, 3, 5], lift: 2.4, toeBoards: true })
      const planks = mesh(s.geometries().get('plank'))
      if (full) assert.deepEqual(data, full)
      full = data
      assert.equal(data.ladders.length, 12)
      for (const { start, end, lift } of data.ladders) {
        const axis = V(end).sub(V(start)), side = axis.clone().cross(down).normalize()
        assert.ok(Math.abs(axis.angleTo(down) * 180 / Math.PI - 164) < 1)
        const back = axis.clone().setY(0).normalize().negate()
        for (const sign of [-1, 1]) {
          const foot = V(start).addScaledVector(side, 0.21 * sign)
          if (lift === 1) assert.equal(foot.y, 0)
          else assert.ok(new Raycaster(foot.addScaledVector(down, -0.02), down, 0, 0.03).intersectObject(planks).length)
          for (const d of [0, 0.32, 0.63]) {
            const p = V(end).addScaledVector(side, 0.21 * sign).addScaledVector(back, d)
            assert.equal(new Raycaster(p.addScaledVector(down, -0.1), down, 0, 0.25).intersectObject(planks).length, 0)
          }
        }
      }
    }
  })
}

test('standalone round and split rungs enter both stiles', () => {
  for (const rungs of ['round', 'split']) {
    const s = new Cuts()
    const { start, end } = timberLadder(s, { height: 2, run: 0.6, rungs })
    assert.deepEqual(start, [0, 0, 0])
    assert.deepEqual(end, [0.6, 2, 0])
    const ladder = mesh(s.geometries().get('timber'))
    for (let i = 1; i < 7; i++) {
      const p = V(start).lerp(V(end), i / 7)
      for (const sign of [-1, 1]) {
        const hit = new Raycaster(p, new Vector3(0, 0, sign)).intersectObject(ladder)[0]
        assert.ok(hit.distance > 0.21 && hit.distance < 0.24)
      }
    }
  }
})

test('socket openings go through the wall and accept putlogs', () => {
  const s = new Sitework()
  const { holes } = timberScaffold(s, { putlogHoles: true, bays: 1, lifts: 1 })
  const g = s.geometries(), wall = mesh(g.get('brickwork')), poles = mesh(g.get('pole'))
  assert.equal(holes.length, 2)
  for (const { centre } of holes) {
    const ray = new Raycaster(V(centre).add(new Vector3(0, 0, 0.1)), new Vector3(0, 0, -1))
    assert.equal(ray.intersectObject(wall).length, 0)
    assert.ok(ray.intersectObject(poles).length)
    ray.ray.origin.y += 0.12
    assert.ok(ray.intersectObject(wall).length)
  }
})

// Collect top-level primitives before merging. Flood from ground contact
// through actual triangle intersections, including cord turns and the hoist.
function piecesOf(s) {
  const pieces = []
  let nested = false
  for (const method of ['skin', 'slab', 'pole', 'beam']) {
    const draw = s[method].bind(s)
    s[method] = (name, ...args) => {
      if (nested) return draw(name, ...args)
      const buffer = s.set(name), first = buffer.i.length
      nested = true
      draw(name, ...args)
      nested = false
      const points = buffer.i.slice(first).map(i => new Vector3().fromArray(buffer.p, i * 3))
      const box = new Box3().setFromPoints(points).expandByScalar(1e-6)
      pieces.push({ name, points, box })
      return s
    }
  }
  return pieces
}

function crosses(a, b) {
  const ray = new Ray(), hit = new Vector3()
  for (let i = 0; i < a.length; i++) {
    const end = a[i % 3 === 2 ? i - 2 : i + 1]
    ray.origin.copy(a[i])
    ray.direction.subVectors(end, a[i])
    const length = ray.direction.length()
    if (!length) continue
    ray.direction.normalize()
    ray.origin.addScaledVector(ray.direction, -1e-6)
    for (let j = 0; j < b.length; j += 3) {
      if (ray.intersectTriangle(b[j], b[j + 1], b[j + 2], false, hit) && hit.distanceTo(ray.origin) < length + 2e-6) return true
    }
  }
  return false
}

test('every mesh piece has a contact path to the ground', () => {
  for (const detail of ['full', 'low']) {
    const s = new Sitework(), pieces = piecesOf(s)
    timberScaffold(s, { form: 'corner', bays: 2, lifts: 2, detail, hoist: true, toeBoards: true, putlogHoles: true })
    const free = new Set(pieces.filter(p => p.box.min.y > 0))
    const queue = pieces.filter(p => !free.has(p))
    for (const a of queue) for (const b of free) {
      if (!a.box.intersectsBox(b.box)) continue
      if (crosses(a.points, b.points) || crosses(b.points, a.points)) {
        queue.push(b)
        free.delete(b)
      }
    }
    assert.deepEqual([...free].map(p => [p.name, p.box.getCenter(new Vector3()).toArray()]), [])
  }
})
