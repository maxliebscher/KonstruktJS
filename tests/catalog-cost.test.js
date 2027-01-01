import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial } from 'three'
import { compactAttributes } from '../src/compact.js'
import { createFinishes, prepareStructure } from 'konstruktjs'
import { ownMaterial, releaseMaterials } from '../src/resources.js'
import { markdown, measure, measurements, recipe } from '../tools/measure-catalog.mjs'
import { sample, signature } from './catalog-geometry.js'
import original from './catalog-shapes.json' with { type: 'json' }

test('the measurement table matches every catalogue build and prepared example without timing', async () => {
  const expected = await readFile(new URL('../docs/measurements.md', import.meta.url), 'utf8')
  const actual = markdown(measurements(), false, original)
  // A measured report can come from another machine. Only the time-class
  // column and description depend on the host. Always compare geometry.
  const costs = report => report.split(/\r?\n/).filter(s => s.startsWith('| `'))
    .map(row => row.split(' | ').slice(0, 6).join(' | '))
  const a = costs(actual), b = costs(expected)
  assert.ok(a.length === b.length, 'measurement row count')
  for (const [i, row] of a.entries()) assert.ok(row === b[i], 'stale measurement for ' + row.split('|')[1])
})

test('catalogue counters include instances and drawn groups, counting shared stores once', () => {
  const group = new Group(), g = new BoxGeometry(), a = new MeshBasicMaterial()
  const b = new MeshBasicMaterial({ transparent: true, side: DoubleSide })
  const instanced = new InstancedMesh(g, a, 3)
  group.add(instanced, new Mesh(g, [a, b]))
  g.setDrawRange(3, 9)
  const { calls, triangles, materials, bytes } = measure(group)
  assert.ok(calls === 4 && triangles === 3 * 3 + 1 + 2 * 2 && materials === 2)
  assert.ok(bytes === 24 * (3 + 3 + 2) * 4 + 36 * 2 + 3 * 16 * 4)
  instanced.dispose()
  g.dispose()
  a.dispose()
  b.dispose()
})

test('models share compatible stock materials and release their last lease, even after a host replacement', () => {
  const a = recipe('bench')(), b = recipe('table')(), c = recipe('wattle')()
  const wood = m => m.group.getObjectByName('wood')
  const shared = wood(a).material
  assert.ok(shared === wood(b).material && shared === wood(c).material)
  let releases = 0, hostReleases = 0
  shared.addEventListener('dispose', () => releases++)
  const replacement = wood(a).material = shared.clone()
  replacement.addEventListener('dispose', () => hostReleases++)
  a.dispose()
  a.dispose()
  b.dispose()
  assert.ok(releases === 0 && wood(c).material === shared)
  c.dispose()
  assert.ok(hostReleases === 0)
  replacement.dispose()
  // Use a unique material so other concurrently resident scenes in a host
  // cannot affect this last-owner check.
  const first = new Set(), last = new Set()
  const m = shared.clone()
  m.name = 'lease-check'
  ownMaterial({ material: m }, first)
  ownMaterial({ material: m.clone() }, last)
  let disposed = 0
  m.addEventListener('dispose', () => disposed++)
  releaseMaterials(first)
  assert.ok(disposed === 0)
  releaseMaterials(last)
  assert.ok(disposed === 1)
})

test('a later build never inherits a hidden or modified stock material', () => {
  const first = recipe('bench')()
  const previous = first.group.getObjectByName('wood').material
  previous.visible = false
  const next = recipe('table')()
  try {
    const material = next.group.getObjectByName('wood').material
    assert.ok(material !== previous && material.visible)
    first.dispose()
    const third = recipe('bench')()
    try { assert.ok(third.group.getObjectByName('wood').material === material) }
    finally { third.dispose() }
  } finally {
    previous.visible = true
    first.dispose()
    next.dispose()
  }
})

test('matching finish sets share grain while tint, relief, seed and ownership stay independent', () => {
  const a = recipe('bench')(), b = recipe('table')(), plain = recipe('bench')()
  const first = createFinishes({ size: 128, seed: 314 }), next = createFinishes({ size: 128, seed: 314 })
  const other = createFinishes({ size: 128, seed: 315 })
  const wood = m => m.group.getObjectByName('wood').material
  first.apply(a.group, { wood: 0xff0000, relief: .5 })
  next.apply(b.group, { wood: 0x00ff00 })
  const map = wood(a).map
  assert.ok(map && map === wood(b).map && wood(a) !== wood(b))
  assert.ok(wood(a).color.g === 0 && wood(b).color.r === 0 && wood(a).bumpScale < wood(b).bumpScale)
  assert.ok(!wood(plain).map)
  other.apply(plain.group)
  assert.ok(wood(plain).map !== map)
  let released = 0
  map.addEventListener('dispose', () => released++)
  a.dispose()
  first.dispose()
  first.dispose()
  assert.ok(released === 0 && wood(b).map === map)
  b.dispose()
  next.dispose()
  assert.ok(released === 1)
  plain.dispose()
  other.dispose()
})

test('finishing a placement updates its siblings and future rows only at that detail', () => {
  const kit = prepareStructure('bench', [{ x: 0, z: 0 }, { x: 1.8, z: 0 }])
  const make = detail => kit.instantiate([{ id: 'one', matrix: new Matrix4() }], detail)
  const wood = row => row.group.getObjectByName('wood').material
  const a = make(), b = make(), low = make('low')
  const finish = createFinishes({ size: 128 })
  finish.apply(a.group)
  assert.ok(wood(a).map && wood(a) === wood(b) && wood(b) === wood(make()))
  assert.ok(!wood(low).map)
  a.dispose()
  kit.dispose()
  finish.dispose()
})

test('normalized attributes retain colour and normal precision without clipping bright pigments', () => {
  const g = new BufferGeometry()
  const values = Float32Array.from({ length: 2048 * 3 }, (_, i) => (i % 257) / 257)
  const normals = values.map(x => 2 * x - 1)
  g.setAttribute('position', new BufferAttribute(new Float32Array(values.length), 3))
  g.setAttribute('color', new BufferAttribute(values, 3))
  g.setAttribute('normal', new BufferAttribute(normals, 3))
  compactAttributes(g)
  const { color, normal } = g.attributes
  assert.ok(color.normalized && normal.normalized)
  for (let i = 0; i < color.count; i++) {
    assert.ok(Math.abs(color.getX(i) - values[3 * i]) <= .5 / 65535)
    assert.ok(Math.abs(normal.getY(i) - normals[3 * i + 1]) <= .5 / 32767)
  }
  values[14] = 1.25
  g.setAttribute('color', new BufferAttribute(values, 3))
  compactAttributes(g)
  assert.ok(g.attributes.color.array === values && g.attributes.color.getZ(4) === 1.25)
  g.dispose()
})

function overlap(a, b) {
  let union = 0, intersection = 0
  for (let i = 0; i < a.length; i++) {
    union += a[i] | b[i]
    intersection += a[i] & b[i]
  }
  return intersection / union
}

// Keep the reference shapes fixed so a change in catalogue ranking cannot hide a regression.
for (const [kind, before] of Object.entries(original)) {
  test(kind + ' preserves full-detail bounds, material areas and four projected silhouettes', () => {
    const model = recipe(kind)()
    try {
      const { bounds, surface, masks } = sample(model)
      for (const [i, value] of before.bounds.entries())
        assert.ok(Math.abs(value - bounds[i]) < 1e-6, 'bound ' + i + ': ' + bounds[i] + ' vs ' + value)
      assert.ok(Object.keys(surface).length === Object.keys(before.surface).length, 'material count')
      for (const [name, area] of Object.entries(before.surface))
        assert.ok(Math.abs(surface[name] - area) <= 1e-7 * Math.max(1, area), name + ' area ' + surface[name] + ' vs ' + area)
      for (const [i, mask] of masks.entries())
        assert.ok(signature(mask) === before.silhouettes[i], 'silhouette ' + i)
      const measured = measure(model.group)
      assert.ok(measured.calls === measured.materials, 'one submission per material')
      assert.ok(measured.calls <= before.calls && measured.triangles <= before.triangles)
      assert.ok(measured.bytes < before.bytes * .9, 'buffer bytes ' + measured.bytes + ' vs ' + before.bytes)

      const far = recipe(kind, 'low')()
      try {
        const cost = measure(far.group)
        assert.ok(cost.calls === cost.materials && cost.calls <= before.lowCalls && cost.bytes <= before.lowBytes)
        assert.ok(cost.triangles <= before.low && cost.triangles < before.triangles * .36)
        // Use the *near* camera frame. Refitting each view would hide a
        // displaced footing, narrowed deck or missing roof.
        const low = sample(far, model.bounds)
        for (const [i, mask] of masks.entries()) {
          const ratio = overlap(mask, low.masks[i])
          // Thin woven gaps appear and disappear between pixel centres.
          const min = kind === 'fishWeir' && i === 3 ? .80 : .90
          assert.ok(ratio >= min, 'low silhouette ' + i + ' overlap ' + ratio)
        }
      } finally { far.dispose() }
    } finally { model.dispose() }
  })
}
