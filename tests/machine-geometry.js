import { Triangle, Vector3 } from 'three'
import { vec } from './river-geometry.js'

// A bearing is on both physical surfaces. Check the indexed geometry,
// including caps, in the same world frame as each published station.
export function distance(model, id, point) {
  const part = model.plan.parts.find(p => p.id === id)
  const mesh = model.group.children.find(o => o.name === part.material), g = mesh.geometry
  const p = vec(point).sub(mesh.position), q = new Vector3(), face = new Triangle()
  let d = Infinity
  for (let i = 3*part.triangleStart; i < 3*(part.triangleStart+part.triangleCount); i += 3) {
    face.a.fromBufferAttribute(g.attributes.position, g.index.array[i])
    face.b.fromBufferAttribute(g.attributes.position, g.index.array[i+1])
    face.c.fromBufferAttribute(g.attributes.position, g.index.array[i+2])
    if (face.getArea() < 1e-12) continue
    d = Math.min(d, face.closestPointToPoint(p,q).distanceTo(p))
  }
  return d
}

// The first cap of each extruded cog retains the outline in winding order.
export function cap(model, part) {
  const mesh = model.group.getObjectByName(part.material), g = mesh.geometry
  const start = part.triangleStart * 3, n = part.triangleCount / 4 + 1
  const ids = new Set(g.index.array.slice(start, start + 3 * (n - 2)))
  return Array.from(ids, i => new Vector3().fromBufferAttribute(g.attributes.position, i).add(mesh.position))
}

export function separation(a, b) {
  let closest = Infinity
  for (const [j, p] of a.entries()) {
    const q = a[(j+1) % a.length], x = q.x-p.x, z = q.z-p.z
    for (const v of b) {
      const t = Math.max(0, Math.min(1, ((v.x-p.x)*x + (v.z-p.z)*z)/(x*x+z*z)))
      closest = Math.min(closest, Math.hypot(p.x+t*x-v.x,p.z+t*z-v.z))
    }
  }
  return closest
}
