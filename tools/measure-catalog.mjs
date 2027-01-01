import { readFile, writeFile } from 'node:fs/promises'
import { DoubleSide, Matrix4 } from 'three'
import { buildStructure, kinds, prepareStructure } from 'konstruktjs'
import { detailLevels } from '../src/structure.js'
import { catalog, example, modelOptions, terrain } from '../demo/catalog.js'

// Use the same dimensions, seed, slope and river bed as the catalogue viewer.
export function recipe(kind, detail = 'full', preset, factory = buildStructure) {
  const input = example(kind, preset)
  const { points, slope } = input
  const options = { ...modelOptions(input), detail }
  const ground = terrain(slope, kind, points, options)
  return () => factory(kind, points, options, ground)
}

// Count actual submissions, including indexed groups, transparent back passes
// and instance multiplicity. A shared backing store is resident only once.
export function measure(group) {
  const buffers = new Set(), materials = new Set()
  let calls = 0, triangles = 0
  function buffer(attribute) {
    if (attribute) buffers.add(attribute.array.buffer)
  }
  group.traverseVisible(mesh => {
    if (!mesh.isMesh) return
    const g = mesh.geometry
    buffer(g.index)
    for (const attr of Object.values(g.attributes)) buffer(attr)
    for (const list of Object.values(g.morphAttributes)) list.forEach(buffer)
    buffer(mesh.instanceMatrix)
    buffer(mesh.instanceColor)
    const instances = mesh.isInstancedMesh ? mesh.count : 1
    const length = g.index?.count ?? g.attributes.position.count
    const { start, count } = g.drawRange
    function draw(material, from = 0, size = length) {
      if (!material?.visible || !instances) return
      const end = Math.min(length, start + count, from + size)
      const n = Math.floor((end - Math.max(start, from, 0)) / 3)
      if (n <= 0) return
      const passes = material.transparent && material.side === DoubleSide && !material.forceSinglePass ? 2 : 1
      calls += passes
      triangles += n * instances * passes
      materials.add(material)
    }
    if (Array.isArray(mesh.material)) {
      for (const part of g.groups) draw(mesh.material[part.materialIndex], part.start, part.count)
    } else draw(mesh.material)
  })
  let bytes = 0
  for (const b of buffers) bytes += b.byteLength
  return { calls, triangles, materials: materials.size, bytes }
}

function buildClass(build, model, timed) {
  if (!timed) {
    // A repeatable work estimate on machines where benchmarking is disabled.
    const work = model.stats.triangles + 12 * model.stats.members
    return work < 5000 ? 'S' : work < 20000 ? 'M' : work < 80000 ? 'L' : 'XL'
  }
  const samples = []
  for (let i = 0; i < 5; i++) {
    const start = performance.now()
    const sample = build()
    samples.push(performance.now() - start)
    sample.dispose()
  }
  const ms = samples.sort((a, b) => a - b)[2]
  return ms < 5 ? 'S' : ms < 20 ? 'M' : ms < 80 ? 'L' : 'XL'
}

export function measurements(timed = false) {
  const entries = new Set(catalog.map(row => row.kind))
  if (entries.size !== catalog.length || entries.size !== kinds.length || kinds.some(k => !entries.has(k)))
    throw new Error('Public kinds and catalogue disagree')
  const rows = []
  for (const kind of entries) {
    const levels = []
    for (const detail of detailLevels(kind)) {
      const build = recipe(kind, detail)
      const model = build()
      try {
        levels.push({ detail, ...measure(model.group), build: buildClass(build, model, timed) })
      } finally { model.dispose() }
    }
    rows.push({ kind, levels })
  }
  return rows.sort((a, b) => b.levels[0].triangles - a.levels[0].triangles ||
    b.levels[0].bytes - a.levels[0].bytes || a.kind.localeCompare(b.kind, 'en'))
}

function comparison(rows, original) {
  const lines = [
    '', '## Cost of the original twenty', '',
    'These totals use the [twenty highest triangle counts before optimization](../tests/catalog-shapes.json) at revision `3ca5377`. The [near geometry test](../tests/catalog-cost.test.js) keeps that set fixed even if the ranking changes.',
    'Figures compare the original build with the current one.', '',
    '| Detail | Draw calls | Triangles | Buffer bytes |',
    '| --- | ---: | ---: | ---: |'
  ]
  const selected = rows.filter(row => original[row.kind])
  if (selected.length !== 20) throw new Error('Expected the original twenty catalogue entries')
  for (const low of [false, true]) {
    const pair = (key, previous) => {
      const a = selected.reduce((sum, { kind }) => sum + original[kind][previous], 0)
      const b = selected.reduce((sum, { levels }) => sum + levels.at(low ? -1 : 0)[key], 0)
      const change = (b / a - 1) * 100
      return a === b ? b.toLocaleString('en-US') + ' (unchanged)' :
        a.toLocaleString('en-US') + ' to ' + b.toLocaleString('en-US') + ' (' + change.toFixed(1) + '%)'
    }
    lines.push('| ' + [low ? 'Low' : 'Full', pair('calls', low ? 'lowCalls' : 'calls'),
      pair('triangles', low ? 'low' : 'triangles'), pair('bytes', low ? 'lowBytes' : 'bytes')].join(' | ') + ' |')
  }
  return lines
}

function prepared(rows) {
  const lines = [
    '', '## Prepared placements', '',
    'One full-detail plot with an identity transform. The prepared buffers include instance matrices and colours. The original merged template remains available on the CPU. Larger rows may keep entire material batches to save draws and matrix storage. See [placement](placement.md).',
    '', '| Structure | Merged calls | Prepared calls | Merged bytes | Prepared bytes |',
    '| --- | ---: | ---: | ---: | ---: |'
  ]
  for (const kind of ['raisedBed', 'planter', 'shelter', 'plaza', 'suspensionBridge']) {
    const base = rows.find(row => row.kind === kind).levels[0]
    const kit = recipe(kind, 'full', undefined, prepareStructure)()
    try {
      const row = kit.instantiate([{ id: 'one', matrix: new Matrix4() }])
      const cost = measure(row.group)
      if (cost.triangles !== base.triangles) throw new Error('Placement changed triangle count for ' + kind)
      lines.push('| `' + kind + '` | ' + [base.calls, cost.calls, base.bytes, cost.bytes].join(' | ') + ' |')
    } finally { kit.dispose() }
  }
  return lines
}

export function markdown(rows, timed, original) {
  const columns = ['Detail', 'Draw calls', 'Triangles', 'Materials', 'Buffer bytes', 'Build class']
  const keys = ['detail', 'calls', 'triangles', 'materials', 'bytes', 'build']
  const lines = [
    '# Catalogue measurements', '',
    'Generated by `node --max-old-space-size=2500 tools/measure-catalog.mjs' + (timed ? ' --time' : '') + '`.',
    'Each row uses the default catalogue path, options and terrain. Values in a cell follow the **Detail** column in order.',
    'The ' + rows.length + ' examples are ranked by full-detail submitted triangles, breaking ties by buffer bytes.',
    '',
    'Draw calls cover one visible colour pass without culling or shadows. Counts include material groups, instances and any separate transparent back pass.',
    'Materials count distinct material objects used in those draws. Bytes count unique backing stores for attributes, indices and instance data, excluding textures, plans and driver padding.',
    '',
    timed ? 'Build classes use median CPU build time for five builds after one warm-up, excluding disposal. S < 5 ms, M < 20 ms, L < 80 ms, XL ≥ 80 ms.' :
      'Build classes are **estimates** based on generated triangles plus 12 per planned member (one box of planning overhead). S < 5,000, M < 20,000, L < 80,000, XL ≥ 80,000 work units. No clock is read. Use `--time` on a benchmark machine for measured classes.',
    '',
    '| Structure | ' + columns.join(' | ') + ' |',
    '| --- | --- | ---: | ---: | ---: | ---: | --- |'
  ]
  for (const { kind, levels } of rows) {
    const values = keys.map(key => levels.map(row => row[key]).join(' / '))
    lines.push('| `' + kind + '` | ' + values.join(' | ') + ' |')
  }
  if (original) lines.push(...comparison(rows, original))
  lines.push(...prepared(rows))
  return lines.join('\n') + '\n'
}

if (import.meta.main) {
  const timed = process.argv.includes('--time')
  const rows = measurements(timed)
  const original = JSON.parse(await readFile(new URL('../tests/catalog-shapes.json', import.meta.url), 'utf8'))
  await writeFile(new URL('../docs/measurements.md', import.meta.url), markdown(rows, timed, original))
  console.log(rows.length, 'structures,', rows.reduce((n, r) => n + r.levels.length, 0), 'detail builds')
}
