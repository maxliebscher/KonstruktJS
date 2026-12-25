import { BufferGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, Vector3 } from 'three'

const UP = new Vector3(0, 1, 0), SIDE = new Vector3(1, 0, 0)
export function random(seed) { let a = seed >>> 0; const next = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }; next.range = (from, to) => from + (to - from) * next(); return next }

/** Collects the pieces of a building site, one buffer per material. `uv` is in metres and runs along the grain in `v`, `color` holds a tint per piece. */
export class Sitework {
  constructor({ seed = 1, sides = 7, lashings = true } = {}) { this.r = random(seed); this.sides = sides; this.lashings = lashings; this.sets = new Map(); this.frame = new Matrix4() }
  /** Sets the frame of the calls that follow: x along the front, y up, z away from the building. */
  at(matrix) { this.frame = matrix ? matrix.clone() : new Matrix4(); return this }
  set(material) { let s = this.sets.get(material); if (!s) this.sets.set(material, s = { p: [], n: [], uv: [], c: [], i: [] }); return s }
  /** Rows of points `[position, normal, u, v]` joined to a skin. Local frame. */
  skin(material, rows, tint = 1) {
    const s = this.set(material), base = s.p.length / 3, w = rows[0].length, q = new Vector3()
    for (const row of rows) for (const [p, n, u, v] of row) { q.copy(p).applyMatrix4(this.frame); s.p.push(q.x, q.y, q.z); q.copy(n).transformDirection(this.frame); s.n.push(q.x, q.y, q.z); s.uv.push(u, v); s.c.push(tint, tint, tint) }
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < w; i++) { const a = base + j * w + i, b = a + w; s.i.push(a, a + 1, b + 1, a, b + 1, b) }
    return this
  }
  /** Squared piece on three half axes. The longest axis carries the grain, or the second one if `courses` are to stay level. */
  block(material, centre, x, y, z, { tint = 1, shift = this.r() * 7, courses = false } = {}) {
    const axes = [x, y, z], l = axes.map(v => v.length()), long = courses ? 1 : l.indexOf(Math.max(...l))
    for (let k = 0; k < 3; k++) for (const e of [1, -1]) {
      let a = (k + 1) % 3, b = (k + 2) % 3; if (a === long) [a, b] = [b, a]
      const n = axes[k].clone().multiplyScalar(e / l[k]), f = new Vector3().crossVectors(axes[a], axes[b]).dot(n) > 0 ? 1 : -1, o = centre.clone().addScaledVector(axes[k], e)
      this.skin(material, [-1, 1].map(v => [-f, f].map(u => [o.clone().addScaledVector(axes[a], u).addScaledVector(axes[b], v), n, u * l[a] + shift, v * l[b] + shift])), tint)
    }
    return this
  }
  box(material, x, y, z, w, h, d, options) { return this.block(material, new Vector3(x, y, z), new Vector3(w / 2, 0, 0), new Vector3(0, h / 2, 0), new Vector3(0, 0, d / 2), options) }
  /** Squared timber from `a` to `b`, `h` measured upwards. */
  beam(material, a, b, w = 0.1, h = w, options) {
    const A = new Vector3(...a), B = new Vector3(...b), y = B.clone().sub(A), l = y.length(), x = new Vector3().crossVectors(y, Math.abs(y.y) > l * 0.99 ? SIDE : UP).normalize(), z = new Vector3().crossVectors(x, y).normalize()
    return this.block(material, A.add(B).multiplyScalar(0.5), x.multiplyScalar(w / 2), y.multiplyScalar(0.5), z.multiplyScalar(h / 2), options)
  }
  /** Round pole that tapers from `r0` to `r1` and bends by `bow` metres in the middle. */
  pole(material, a, b, r0 = 0.055, r1 = r0 * 0.8, { bow = 0, sides = this.sides, tint = this.r.range(0.8, 1.12) } = {}) {
    const A = new Vector3(...a), y = new Vector3(...b).sub(A), l = y.length(), d = y.clone().normalize(), x = new Vector3().crossVectors(d, Math.abs(d.y) > 0.99 ? SIDE : UP).normalize(), z = new Vector3().crossVectors(d, x), turn = this.r() * 6.28, steps = bow ? 4 : 1, lean = x.clone().multiplyScalar(Math.cos(turn)).addScaledVector(z, Math.sin(turn)), shift = this.r() * 5
    const ring = (t, r) => Array.from({ length: sides + 1 }, (_, i) => { const q = i / sides * Math.PI * 2, n = x.clone().multiplyScalar(Math.cos(q)).addScaledVector(z, Math.sin(q)); return [A.clone().addScaledVector(y, t).addScaledVector(lean, bow * Math.sin(t * Math.PI)).addScaledVector(n, r), n, i / sides * Math.max(0.2, Math.round(r0 * 31) / 5), t * l + shift] })
    this.skin(material, Array.from({ length: steps + 1 }, (_, i) => ring(i / steps, r0 + (r1 - r0) * i / steps)), tint)
    for (const [t, r, n] of [[0, r0, d.clone().negate()], [1, r1, d]]) { const edge = ring(t, r).map(([p, , u]) => [p, n, u, shift]), mid = A.clone().addScaledVector(y, t); if (r > 0.012) this.skin(material, t ? [edge, edge.map(() => [mid, n, shift, shift])] : [edge.map(() => [mid, n, shift, shift]), edge], tint * 1.12) }
    return this
  }
  /** Rope around the crossing of two poles at `p`, given by their directions. */
  lash(p, a, b, r = 0.055) {
    if (!this.lashings) return this
    const A = new Vector3(...a).normalize(), B = new Vector3(...b).normalize(), n = new Vector3().crossVectors(A, B); if (n.lengthSq() < 0.01) return this
    n.normalize(); const o = new Vector3(...p)
    for (const e of [1, -1]) {
      const d = A.clone().addScaledVector(B, e).normalize(), w = new Vector3().crossVectors(d, n), k = 8, turns = this.sides > 6 ? 3 : 1, rows = turns * 2, band = q => Array.from({ length: k + 1 }, (_, i) => { const t = i / k * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), v = w.clone().multiplyScalar(c).addScaledVector(n, s); return [o.clone().addScaledVector(w, c * r * 1.75).addScaledVector(n, s * r * 2.15).addScaledVector(v, Math.abs(Math.sin((q + 1) * Math.PI * turns / 2)) * 0.013).addScaledVector(d, q * 0.034), v, q * 0.034, i / k * r * 11] })
      this.skin('rope', Array.from({ length: rows + 1 }, (_, i) => band(1 - 2 * i / rows)), this.r.range(0.85, 1.1))
    }
    return this
  }
  /** @returns {Map<string, BufferGeometry>} */
  geometries() {
    const out = new Map(); for (const [name, s] of this.sets) { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(s.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(s.n, 3)); g.setAttribute('uv', new Float32BufferAttribute(s.uv, 2)); g.setAttribute('color', new Float32BufferAttribute(s.c, 3)); g.setIndex(s.i); out.set(name, g) }
    return out
  }
  toGroup(materials) {
    const group = new Group(); for (const [name, geometry] of this.geometries()) { if (!materials[name]) throw new Error(`Sitework: no material "${name}"`); const mesh = new Mesh(geometry, materials[name]); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh) }
    return group
  }
}
