// Setts, slabs and kerbs laid stone by stone along a line, instanced in chunks with two levels of detail. Metres, y up.
import { BufferAttribute, BufferGeometry, Color, DataTexture, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, MeshStandardMaterial, RepeatWrapping, RGBAFormat, Vector3 } from 'three'

function stream(seed) {
  let a = seed >>> 0
  const next = () => {
    a = a + 0x6d2b79f5 | 0
    let t = Math.imul(a ^ a >>> 15, 1 | a)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
  next.range = (a, b) => a + (b - a) * next()
  return next
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/**
 * `course` is the depth of one row and `length` the range of stone lengths, both with their joint `gap`. `lift` is the
 * height of the crown above the ground, `rough` the largest height error, `tilt` in radians, `bond` lays rows across the
 * line or along it. `corner` rounds the outline, `bevel` the edge.
 */
export const pavingKinds = {
  setts: { course: 0.15, length: [0.15, 0.24], thickness: 0.09, gap: 0.01, bevel: 0.012, corner: 0.013, dome: 0.005, lift: 0.012, rough: 0.005, tilt: 0.03, bond: 'across', palette: [0x8b857b, 0x7c776f, 0x99928a, 0x857d73, 0x706d69, 0x8d8273] },
  smallSetts: { course: 0.085, length: [0.08, 0.12], thickness: 0.06, gap: 0.007, bevel: 0.006, corner: 0.007, dome: 0.002, lift: 0.008, rough: 0.004, tilt: 0.03, bond: 'across', palette: [0x77736c, 0x68655f, 0x827c73, 0x716a61] },
  slabs: { course: 0.34, length: [0.36, 0.62], thickness: 0.07, gap: 0.008, bevel: 0.005, corner: 0.005, dome: 0, lift: 0.012, rough: 0.003, tilt: 0.006, bond: 'across', palette: [0xb0a797, 0xa79e90, 0xb9b1a2, 0x9d9588] },
  kerb: { course: 0.3, length: [0.8, 1.25], thickness: 0.3, gap: 0.009, bevel: 0.018, corner: 0.006, dome: 0, lift: 0, rough: 0.003, tilt: 0.004, bond: 'along', palette: [0xa0978a, 0x958d81, 0xaba293] }
}

// Unit stone: outline 1 x 1, crown at y = 0. Edges are given in metres and divided by the mean size.
function stone(K, size, seed, low) {
  const r = stream(seed * 97 + 5), [L, W] = size, pos = [], nor = [], col = [], idx = [], n = low ? 4 : 8
  const c = [Math.min(0.3, K.corner / L), Math.min(0.3, K.corner / W)], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  // Outline, clockwise seen from below. Every corner sits a little wrong, as on a split stone.
  const wob = q.map(() => [r.range(0, 0.025), r.range(0, 0.035)].map(v => K.dome ? v : 0)), outline = low ? q.map(([x, z], i) => [x * (0.5 - wob[i][0]), z * (0.5 - wob[i][1])])
    : q.flatMap(([x, z], i) => { const X = x * (0.5 - wob[i][0]), Z = z * (0.5 - wob[i][1]), a = [X - x * c[0], Z], b = [X, Z - z * c[1]]; return i % 2 ? [b, a].reverse() : [b, a] })
  const b = K.bevel, rings = low ? [[0, -b * 1.4, 0.7, 0.75], [b, 0, 0.12, 1]] : [[0, -K.thickness, 1, 0.2], [0, -b, 0.85, 0.5], [b * 0.3, -b * 0.3, 0.6, 0.82], [b, 0, 0.14, 1]]
  for (const [inset, y, out, shade] of rings) for (const [x, z] of outline) {
    const k = [1 - 2 * inset / L, 1 - 2 * inset / W], l = Math.hypot(x / 0.5, z / 0.5) || 1, u = Math.sqrt(1 - Math.min(1, out) ** 2 * 0.999)
    pos.push(x * k[0], y, z * k[1]); nor.push(x / 0.5 / l * out, u, z / 0.5 / l * out); col.push(shade, shade, shade)
  }
  for (let ring = 0; ring + 1 < rings.length; ring++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = ring * n + i, B = ring * n + j; idx.push(A, B + n, B, A, A + n, B + n) }
  const top = (rings.length - 1) * n, mid = pos.length / 3
  pos.push(0, K.dome, 0); nor.push(0, 1, 0); col.push(1, 1, 1)
  for (let i = 0; i < n; i++) idx.push(top + i, mid, top + (i + 1) % n)
  const g = new BufferGeometry()
  for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new BufferAttribute(new Float32Array(list), 3))
  return g.setIndex(idx)
}

function grain(size = 256) {
  const r = stream(11), data = new Uint8Array(size * size * 4)
  for (let c = 0; c < 4; c++) {
    const sum = new Float32Array(size * size)
    for (let cells = c < 2 ? 8 : 32, gain = 1; cells <= size / 2; cells *= 2, gain *= 0.62) {
      const grid = Float32Array.from({ length: cells * cells }, r), g = (i, j) => grid[j % cells * cells + i % cells]
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = x * cells / size, v = y * cells / size, i = Math.floor(u), j = Math.floor(v), a = (u - i) ** 2 * (3 - 2 * (u - i)), b = (v - j) ** 2 * (3 - 2 * (v - j))
        sum[y * size + x] += gain * ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b)
      }
    }
    let lo = Infinity, hi = -Infinity
    for (const v of sum) { lo = Math.min(lo, v); hi = Math.max(hi, v) }
    sum.forEach((v, i) => { data[i * 4 + c] = 255 * (v - lo) / (hi - lo) })
  }
  const t = new DataTexture(data, size, size, RGBAFormat)
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  return t
}

/**
 * Stone with grain, worn polish and damp patches in world space. `stoneState` holds damp and wear of each stone from 0 to 1.
 * The shader part needs `WebGLRenderer`.
 */
export function createPavingMaterial({ roughness = 0.86, bump = 0.5, ...options } = {}) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness, ...options }), map = { value: grain() }
  m.onBeforeCompile = s => {
    s.uniforms.stoneGrain = map
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#ifdef USE_INSTANCING\nattribute vec2 stoneState;\n#endif\nvarying vec2 vStone; varying vec3 vPave;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 pavePoint = vec4(transformed, 1.); vStone = vec2(0.);\n#ifdef USE_INSTANCING\npavePoint = instanceMatrix * pavePoint; vStone = stoneState;\n#endif\nvPave = (modelMatrix * pavePoint).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vStone; varying vec3 vPave; uniform sampler2D stoneGrain; float paveRough;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 pq = vPave.xz + vPave.y * .7; vec4 pa = texture2D(stoneGrain, pq * .17), pb = texture2D(stoneGrain, pq * 1.9 + .3), pc = texture2D(stoneGrain, pq * 6.1);
        float damp = clamp(vStone.x + (pa.r - .5) * .5 * step(.02, vStone.x), 0., 1.);
        diffuseColor.rgb *= (.72 + .56 * pb.b) * (.82 + .36 * pc.a) * (.9 + .2 * pa.g) * mix(1., .42, damp);
        paveRough = clamp(${roughness.toFixed(3)} + (pb.a - .5) * .3 + (pc.b - .5) * .16 - .3 * vStone.y - .55 * damp, .12, 1.);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = paveRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + mat3(viewMatrix) * vec3(pc.a - .5 + (pb.b - .5) * .6, 0., pc.b - .5 + (pb.a - .5) * .6) * ${bump.toFixed(3)});`)
  }
  m.customProgramCacheKey = () => `paving-${roughness}-${bump}`
  m.addEventListener('dispose', () => map.value.dispose())
  return m
}

// Rounded centre line as closely spaced stations with position and direction.
function stations(points) {
  if (!Array.isArray(points) || points.length < 2 || points.flat().some(v => !Number.isFinite(v))) throw new RangeError('A paving line needs at least two finite [x, z] points')
  let line = points.map(p => [p[0], p[1]])
  if (line.length > 2) for (let k = 0; k < 3; k++) line = line.flatMap((p, i) => { const a = line[i - 1], b = line[i + 1], mix = (q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; return a && b ? [mix(a, 0.25), mix(b, 0.25)] : [p] })
  const s = [0]
  for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  if (!(s.at(-1) > 0)) throw new RangeError('A paving line needs a length')
  const dir = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] })
  let i = 1
  return { length: s.at(-1), at(d) {
    while (i < s.length - 1 && s[i] < d) i++
    while (i > 1 && s[i - 1] > d) i--
    const t = (d - s[i - 1]) / (s[i] - s[i - 1] || 1), a = line[i - 1], b = line[i], k = clamp(t), u = dir[i - 1][0] + (dir[i][0] - dir[i - 1][0]) * k, v = dir[i - 1][1] + (dir[i][1] - dir[i - 1][1]) * k, l = Math.hypot(u, v)
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, u / l, v / l]
  } }
}

/**
 * Lays stones along `line`, a list of [x, z]. `band` gives the offsets to the right of the line that are covered.
 * `height(x, z)` is the finished ground, `mask(x, z)` keeps a stone where it returns true. `look(x, z, random)` may
 * return `{ tone, tint, damp, wear, sink }` for a stone. Returns the group, `update(camera)` for the detail and the count.
 */
export function createPaving({ kind = 'setts', line, band = [-1, 1], height = () => 0, mask, look, seed = 1, material, chunk = 9, near = 16, castShadow = false, ...changes } = {}) {
  if (typeof kind === 'string' && !Object.hasOwn(pavingKinds, kind)) throw new RangeError('Unknown paving kind: ' + kind)
  const K = { ...(typeof kind === 'string' ? pavingKinds[kind] : kind), ...changes }, path = stations(line), r = stream(seed), [b0, b1] = band
  if (!(b1 > b0) || !(K.course > 0) || !(K.length[0] > K.gap) || !(K.length[1] >= K.length[0]) || !(K.gap >= 0)) throw new RangeError('Invalid paving measures')
  const along = K.bond === 'along', rows = along ? b1 - b0 : path.length, runs = along ? path.length : b1 - b0, count = Math.max(1, Math.round(rows / K.course)), C = rows / count
  const chunks = new Map(), palette = K.palette.map(c => new Color(c)), up = new Vector3(), ex = new Vector3(), ez = new Vector3(), stones = []
  for (let row = 0; row < count; row++) {
    let u = -r() * K.length[1]
    while (u < runs) {
      const l = r.range(...K.length), from = Math.max(0, u), to = Math.min(runs, u + l); u += l
      const size = to - from
      if (size < K.length[0] * 0.45) continue
      const v = (row + 0.5) * C, d = along ? from + size / 2 : v, o = b0 + (along ? v : from + size / 2), [px, pz, dx, dz] = path.at(d), x = px - dz * o, z = pz + dx * o
      const h = [r(), r(), r(), r(), r()]
      if (mask && !mask(x, z)) continue
      const f = look?.(x, z, h[4]) ?? {}, L = size - K.gap, W = C - K.gap
      // x runs along the stone, z across it.
      if (along) { ex.set(dx, 0, dz); ez.set(-dz, 0, dx) } else { ex.set(-dz, 0, dx); ez.set(-dx, 0, -dz) }
      const a = height(x - ex.x * L / 2, z - ex.z * L / 2), b = height(x + ex.x * L / 2, z + ex.z * L / 2), c = height(x - ez.x * W / 2, z - ez.z * W / 2), e = height(x + ez.x * W / 2, z + ez.z * W / 2)
      ex.y = (b - a) / L + (h[0] - 0.5) * 2 * K.tilt; ez.y = (e - c) / W + (h[1] - 0.5) * 2 * K.tilt
      up.crossVectors(ez, ex).normalize(); ex.normalize(); ez.crossVectors(ex, up).normalize()
      const y = (a + b + c + e) / 4 + K.lift + (h[2] - 0.5) * 2 * K.rough - (f.sink ?? 0)
      if (![x, y, z].every(Number.isFinite)) throw new RangeError('The ground height must be finite')
      const matrix = new Matrix4().makeBasis(ex.clone().multiplyScalar(L), up, ez.clone().multiplyScalar(W)).setPosition(x, y, z)
      const colour = palette[Math.floor(h[3] * palette.length)].clone().multiplyScalar((0.86 + 0.28 * h[4]) * (f.tone ?? 1))
      if (f.tint) colour.multiply(f.tint)
      const key = Math.floor(x / chunk) + '/' + Math.floor(z / chunk)
      if (!chunks.has(key)) chunks.set(key, [])
      const s = { matrix, colour, damp: clamp(f.damp ?? 0), wear: clamp(f.wear ?? 0) }
      chunks.get(key).push(s); stones.push(s)
    }
  }
  const mean = [(K.length[0] + K.length[1]) / 2 - K.gap, C - K.gap], group = new Group(), shapes = { near: [1, 2, 3].map(i => stone(K, mean, i, false)), far: [stone(K, mean, 1, true)] }, own = !material, skin = material ?? createPavingMaterial(), parts = []
  group.name = 'paving'
  for (const list of chunks.values()) {
    const part = { near: new Group(), far: new Group(), centre: new Vector3(), reach: 0 }
    for (const level of ['near', 'far']) shapes[level].forEach((g, i, all) => {
      const mine = list.filter((_, j) => j % all.length === i)
      if (!mine.length) return
      const shape = g.clone(), state = new InstancedBufferAttribute(new Float32Array(mine.length * 2), 2)
      const mesh = new InstancedMesh(shape, skin, mine.length)
      mine.forEach((s, j) => { mesh.setMatrixAt(j, s.matrix); mesh.setColorAt(j, s.colour); state.setXY(j, s.damp, s.wear) })
      shape.setAttribute('stoneState', state)
      mesh.receiveShadow = true; mesh.castShadow = castShadow; mesh.computeBoundingBox(); mesh.computeBoundingSphere(); mesh.name = `paving-${level}`
      if (mesh.boundingSphere.radius > part.reach) { part.reach = mesh.boundingSphere.radius; part.centre.copy(mesh.boundingSphere.center) }
      part[level].add(mesh)
    })
    part.near.visible = false
    group.add(part.near, part.far); parts.push(part)
  }
  const eye = new Vector3()
  return {
    group, material: skin, stones, get count() { return stones.length },
    /** Swaps chunks between full stones and plain ones by the distance to the camera. */
    update(camera) {
      group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld))
      for (const p of parts) { const close = eye.distanceTo(p.centre) - p.reach < near; p.near.visible = close; p.far.visible = !close }
    },
    dispose() { group.traverse(m => { if (m.isInstancedMesh) { m.geometry.dispose(); m.dispose() } }); if (own) skin.dispose(); group.removeFromParent() }
  }
}
