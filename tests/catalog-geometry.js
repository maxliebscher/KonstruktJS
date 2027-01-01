import { createHash } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { Matrix4, Vector3 } from 'three'
import { measurements, recipe } from '../tools/measure-catalog.mjs'

// Expand instances in model space. Always read the index, including repeated
// corners of a hard edge. The callback borrows all three points.
export function triangles(group, visit) {
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), transform = new Matrix4()
  group.updateMatrixWorld(true)
  group.traverseVisible(mesh => {
    if (!mesh.isMesh) return
    const { index, attributes: { position }, drawRange } = mesh.geometry
    const end = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count)
    const copies = mesh.isInstancedMesh ? mesh.count : 1
    for (let instance = 0; instance < copies; instance++) {
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(instance, transform)
        transform.premultiply(mesh.matrixWorld)
      } else transform.copy(mesh.matrixWorld)
      for (let i = drawRange.start; i + 2 < end; i += 3) {
        a.fromBufferAttribute(position, index?.array[i] ?? i).applyMatrix4(transform)
        b.fromBufferAttribute(position, index?.array[i + 1] ?? i + 1).applyMatrix4(transform)
        c.fromBufferAttribute(position, index?.array[i + 2] ?? i + 2).applyMatrix4(transform)
        visit(a, b, c, mesh, i / 3, instance)
      }
    }
  })
}

const size = 96
// Orthographic pixel centres. Independent of a GPU, depth precision, winding
// or how the triangles are ordered into batches. Holes stay empty.
function view(bounds, right, up) {
  const center = bounds.getCenter(new Vector3()), span = bounds.getSize(new Vector3())
  function axis(v) {
    const length = Math.abs(v.x) * span.x + Math.abs(v.y) * span.y + Math.abs(v.z) * span.z
    v.multiplyScalar((size - 4) / length)
    const origin = (size - 1) / 2 - center.dot(v)
    return p => p.dot(v) + origin
  }
  const x = axis(right), y = axis(up)
  const pixels = new Uint8Array(size * size)
  function draw(a, b, c) {
    const ax = x(a), ay = y(a), bx = x(b), by = y(b), cx = x(c), cy = y(c)
    const bottom = Math.max(0, Math.ceil(Math.min(ay, by, cy)))
    const top = Math.min(size - 1, Math.floor(Math.max(ay, by, cy)))
    if (bottom > top) return
    const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx)))
    const right = Math.min(size - 1, Math.floor(Math.max(ax, bx, cx)))
    const abx = bx - ax, aby = by - ay, acx = cx - ax, acy = cy - ay
    const det = abx * acy - aby * acx
    if (det === 0) return
    for (let j = bottom; j <= top; j++) for (let i = left; i <= right; i++) {
      const k = j * size + i
      if (pixels[k]) continue
      const u = (i - ax) * acy - (j - ay) * acx
      const v = (j - ay) * abx - (i - ax) * aby
      if (det > 0 ? u >= 0 && v >= 0 && u + v <= det : u <= 0 && v <= 0 && u + v >= det) pixels[k] = 1
    }
  }
  return { draw, pixels }
}

export function sample(model, frame = model.bounds) {
  const views = [
    view(frame, new Vector3(1,0,0), new Vector3(0,1,0)),
    view(frame, new Vector3(0,0,1), new Vector3(0,1,0)),
    view(frame, new Vector3(1,0,0), new Vector3(0,0,1)),
    view(frame, new Vector3(2,0,-1), new Vector3(-1,5,-2))
  ]
  const areas = new Map(), u = new Vector3(), v = new Vector3()
  triangles(model.group, (a, b, c, mesh) => {
    const area = u.subVectors(b, a).cross(v.subVectors(c, a)).length() / 2
    areas.set(mesh.material, (areas.get(mesh.material) ?? 0) + area)
    for (const camera of views) camera.draw(a, b, c)
  })
  const surface = {}
  for (const [material, area] of areas) {
    let name = material.name
    if (name in surface) name += '-' + material.color.getHexString()
    surface[name] = area
  }
  const bounds = [...model.bounds.min, ...model.bounds.max]
  return { bounds, surface, masks: views.map(camera => camera.pixels) }
}

export const signature = mask => createHash('sha256').update(mask).digest('hex').slice(0, 24)

// Record once on the unmodified checkout. Never refresh the reference as part
// of the tests or the measurement report.
if (import.meta.main) {
  const rows = measurements().slice(0, 20)
  const shapes = {}
  for (const { kind, levels } of rows) {
    const model = recipe(kind)()
    try {
      const { bounds, surface, masks } = sample(model)
      const near = levels[0], far = levels.at(-1)
      shapes[kind] = { bounds, surface, silhouettes: masks.map(signature),
        calls: near.calls, triangles: near.triangles, bytes: near.bytes, low: far.triangles, lowCalls: far.calls, lowBytes: far.bytes }
    } finally { model.dispose() }
  }
  await writeFile(new URL('catalog-shapes.json', import.meta.url), JSON.stringify(shapes, null, 2) + '\n', { flag: 'wx' })
}
