import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three'
import { buildStructure, kinds } from 'konstruktjs'
import { presets } from '../demo/presets.js'
import { detailLevels } from '../src/structure.js'
import { inspectExample, investigate } from './construction.js'

// Only count edges still unmatched after joining adjacent pieces. These are
// the boundaries designed to remain open in the example assemblies.
const openEdges = {
  // Tiles have separate sheathing beneath them. The saddle courses lap.
  gazebo: { 'roof-tile': 4 }, shelter: { 'roof-cover': 3 },
  waterMill: { 'roof-tile': 50, 'ridge-cap': 12, 'hip-cap': 12 },
  // Side cuts under the cheeks, the gunwales and lines let into posts.
  radialSteps: { landing: 14, tread: 6, riser: 2, tier: 2, 'entry-tread': 2 },
  shipMill: { 'hull-strake': 20 }, rope: { rope: 12 },
  // Inlet cuts in the roadbed and layers seated on a separate solid bed.
  drain: { 'gravel-fill': Infinity },
  road: { carriageway: 8, gutter: 6, shoulder: 3, 'drain-frame': 64, 'drain-sump': 22,
    sidewalk: Infinity, 'sidewalk-joint': Infinity, 'crossing-tactile': Infinity },
  // Carvings bedded against the stone and line ends buried in sockets.
  fallenCapital: { bell: 176, 'abacus-flower': 72, 'lifting-boss': 8 },
  columnDrum: { 'lifting-boss': 8 }, entablature: { 'lifting-boss': 8 }, archSpringer: { 'lifting-boss': 8 },
  treadwheelCrane: { 'hoisting-line': 16, 'lifting-hook': 10 },
  houseHoist: { 'hoisting-line': 16, 'lifting-hook': 10 }
}

function check(kind, report) {
  for (const [type, issues] of Object.entries(report)) for (const issue of issues) {
    const { part, other, edges, count, need, depth } = issue
    if (type === 'open') {
      if (issue.sheet && ['leaves','cloth-panel','glass-pane','film-sheet','door-leaf','roof-vent-leaf'].includes(part.role)) continue
      if (edges <= openEdges[kind]?.[part.role]) continue
    }
    // The inlet and its ferrule hang from the host gutter above the barrel.
    if (type === 'floating' && kind === 'rainBarrel' && part.role === 'downpipe' && count === 2) continue
    assert.fail([type, part.id, other?.id, need, depth && depth + ' m', edges && edges + ' edges'].filter(Boolean).join(' '))
  }
}

for (const kind of kinds) for (const detail of detailLevels(kind))
  test(kind + ' ' + detail + ' construction, winding, joints and exposed surfaces', () => {
    check(kind, inspectExample(kind, detail))
  })

for (const [kind, variants] of Object.entries(presets))
  for (const [preset] of variants.slice(1)) for (const detail of detailLevels(kind))
    test(kind + ' ' + preset + ' ' + detail + ' preset construction', () => {
      check(kind, inspectExample(kind, detail, preset))
    })

const span = [{ x: 0, z: 0 }, { x: 7, z: 0 }]
for (const detail of ['full', 'low']) {
  test('roof members bear at the eaves and clear steep and shallow covers, ' + detail, () => {
    function inspect(kind, options) {
      const m = buildStructure(kind, span, { ...options, detail })
      try { check(kind, investigate(m, () => 0)) }
      finally { m.dispose() }
    }
    for (const [shape, radius, roofRise] of [['square',1.8,1.7], ['hexagon',2.8,1.05], ['octagon',5,.55]])
      inspect('gazebo', { shape, radius, roofRise })
    for (const roofShape of ['gabled','hipped'])
      for (const [width, height, eaveHeight] of [[1.8,6,1.7], [3.2,3.3,2.3], [6,2.7,2.35]])
        inspect('shelter', { roofShape, width, height, eaveHeight })
  })
}

// Known bad cuts keep each geometric detector independently falsifiable.
function fixture(...boxes) {
  const group = new Group(), parts = []
  const material = new MeshBasicMaterial()
  try {
    for (const [role, x, y, edit] of boxes) {
      const g = new BoxGeometry(), mesh = new Mesh(g, material)
      mesh.name = role + parts.length
      mesh.position.set(x, y, 0)
      group.add(mesh)
      edit?.(g)
      parts.push({ role, material: mesh.name, id: mesh.name, triangleStart: 0,
        triangleCount: Math.min(g.index.count, g.drawRange.count) / 3 })
    }
    return investigate({ group, plan: { kind: 'fixture', parts } }, () => 0)
  } finally {
    for (const mesh of group.children) mesh.geometry.dispose()
    material.dispose()
  }
}

test('the survey catches a missing back, a collapsed face and inverted solids and normals', () => {
  const { open } = fixture(['post', 0, .5, g => g.setDrawRange(0, 30)])
  assert.ok(open.length === 1 && open[0].edges === 4)
  assert.ok(fixture(['post', 0, .5, g => { g.index.array[0] = g.index.array[1] }]).collapsed.length > 0)
  const { normals, reversed } = fixture(['post', 0, .5, g => g.index.array.reverse()])
  assert.ok(normals.length === 12 && reversed.length === 1)
})

test('coincident triangles and visible partial overlaps differ from a flush butt joint', () => {
  const a = ['wall', 0, .5]
  assert.ok(fixture(a,a).duplicates.length === 12)
  const partial = fixture(a, ['wall', .7, .5])
  assert.ok(partial.duplicates.length === 0 && partial.overlap.length > 0)
  const flush = fixture(a, ['wall', 1, .5])
  assert.ok(!flush.duplicates.length && !flush.overlap.length)
})

test('a hanging group, an unsupported beam and a projecting rafter trigger separate reports', () => {
  const { floating, unsupported } = fixture(['post', 0, .5], ['beam', 0, 1.53])
  assert.ok(floating.length === 1 && unsupported.length === 1)
  const touching = fixture(['post', 0, .5], ['beam', 0, 1.5])
  assert.ok(!touching.floating.length && !touching.unsupported.length)
  const { piercing } = fixture(['roof-panel', 0, .5], ['rafter', 0, .532])
  assert.ok(piercing.length === 1 && Math.abs(piercing[0].depth - .032) < 1e-6)
})
