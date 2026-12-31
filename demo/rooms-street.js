import { Color, Group, Matrix4, MeshStandardMaterial, Vector3 } from 'three'
import { buildStructure } from 'konstruktjs'
import * as F from 'konstruktjs/facade'
import { cobbles, plaster, Stonework } from 'konstruktjs/castle'
import { createRoomMaterial } from 'konstruktjs/webgpu'

// Six three-bay fronts. Eight windows and one door each, plus two rooflights.
const kinds = ['medieval', 'renaissance', 'baroque', '19th-century', 'workshop', 'modern']
const wash = [0xf0d6a5, 0xffe6c6, 0xe7bd7d, 0x9caea1, 0xe0b597, 0xf3f2e7]
const storey = [2.91, 3.36, 3.68, 3.51, 3.29, 3.12]
const span = 8.4, slope = -.93, roof = new Matrix4().makeRotationX(slope)
  .setPosition(span / 2, storey[4] * 3, .24)
const roofCentre = new Vector3(5.8, 2.12, -.18).applyMatrix4(roof)
const roofNormal = new Vector3(0, 0, 1).transformDirection(roof)
const focus = [0, 1.94, -.18]
export const views = {
  near: { eye: [0, 1.94, 2.82], target: focus, fov: 42 },
  left: { eye: [-1.94, 1.94, 2.82], target: focus, fov: 35 },
  right: { eye: [1.94, 1.94, 2.82], target: focus, fov: 35 },
  street: { eye: [2.8, 2.65, Math.sqrt(100 - 5.8 ** 2 - 1.03 ** 2) - .18], target: [-3, 3.68, -.18], fov: 43 },
  fronts: { eye: [-4.2, 5.7, 25.82], target: [-4.2, 5.7, -.18], fov: 60 },
  row: { eye: [-4.2, 5.7, 59.82], target: [-4.2, 5.7, -.18], fov: 27 },
  lead: { eye: [-18.76, 1.75, 2.78], target: [-19.45, 1.81, -.18], fov: 42 },
  tilted: { eye: roofCentre.clone().addScaledVector(roofNormal, 3).toArray(), target: roofCentre.toArray(), fov: 36 }
}

function front(m, i) {
  const start = (i - 3.5) * span, f = new F.Frame([start, 0], [start + span, 0])
  const h = storey[i], top = h * 3, windows = [], brick = i === 1 || i === 4
  const door = { s: i % 2 ? 6.85 : 1.55, w: 1.39, h: h - .64, y: .16 }
  for (let floor = 0; floor < 3; floor++) for (const s of [1.55, 4.2, 6.85]) {
    if (floor === 0 && s === door.s) continue
    const w = [1.08, 1.42, 1.43, 1.56, 1.86, 1.97][i]
    const head = i === 2 && floor === 1 ? 'round' : brick || i === 3 ? 'segment' : 'flat'
    windows.push({ s, y: floor * h + .93, w, h: h - 1.5, head, rise: .19, roomKind: kinds[i],
      roomId: 19 + i * 8 + windows.length })
  }
  m.paint(new Color(wash[i]).toArray(), [i * .53, 0], () => {
    m.face(f, [[0, -.12], [span, -.12], [span, top], [0, top]], brick ? 'brick' : 'lime',
      { holes: [...windows, door].map(F.openingOutline), reveal: .23, revealZone: 'stone' })
  })
  F.surround(m, f, door, { width: .15, depth: .076 })
  F.boardDoor(m, f, door, { leaves: 2, style: 'panel' })
  m.box(f, door.s - .86, door.s + .86, -.09, .16, -.18, .34, 'plinth')
  for (const [a, b] of [[0, door.s - .85], [door.s + .85, span]]) F.ledge(m, f, a, b, 0, F.profiles.base(.075, .49), 'plinth')
  for (const o of windows) {
    const a = o.s - o.w / 2, b = o.s + o.w / 2
    F.surround(m, f, o, { width: i === 5 ? .074 : .144, depth: .064, ears: i === 1 ? .07 : 0 })
    F.ledge(m, f, a - .21, b + .21, o.y - .15, F.profiles.sill(.23, .14))
    if (i === 0 || i === 1) F.casement(m, f, o, { d: -.145, rows: 1, transom: .7 })
    else F.windowLights(m, f, o, { d: -.15, bars: 0, frameWidth: .068, rows: i === 2 ? [.68] : [] })
    if (i === 0) F.shutters(m, f, o, { style: 'boards', open: [169, 175] })
    if ((i === 2 || i === 3) && o.y > h && o.y < h * 2)
      F.pediment(m, f, o.s, o.y + o.h + .18, o.w + .54, .4, { depth: .19, bar: .085, type: i === 2 ? 'round' : 'triangle' })
  }
  if (i === 0) for (const x of [.1, 2.86, 5.54, 8.3]) m.box(f, x - .078, x + .078, 0, top, 0, .105, 'wood')
  if (i === 2 || i === 3) F.quoins(m, f, .065, .54, top - .38, { pitch: .47, height: .42, long: .46, short: .3 })
  for (const y of [h, 2 * h]) F.ledge(m, f, 0, span, y, F.profiles.string(.12, .17), i === 0 ? 'wood' : 'stone')
  F.ledge(m, f, 0, span, top - .33, F.profiles.cornice(.34, .33))
  if (i === 2) F.dentils(m, f, .1, span - .1, top - .32, { pitch: .27 })
  // The rooflights use precisely the same pane builder, tilted with the roof.
  const placement = i === 4 ? roof : new Matrix4().makeRotationX(slope).setPosition(start, top, .24)
  m.repeat('roof-' + i, q => {
    const g = new F.Frame([0, 0], [span, 0])
    const lights = i === 4 ? [2.6, 5.8].map((s, j) => ({ s, y: 1.5, w: 1.92, h: 1.24, roomId: 67 + j, roomKind: 'workshop' })) : []
    q.face(g, [[0, 0], [span, 0], [span, 4.7], [0, 4.7]], 'slate', { holes: lights.map(F.openingOutline), reveal: .23 })
    for (const light of lights) {
      F.surround(q, g, light, { zone: 'metal', width: .11, sill: true })
      F.windowLights(q, g, light, { d: -.15, bars: 0 })
    }
  }, placement)
  if (i !== 5) F.chimney(m, f.at(i % 2 ? 7.4 : 1, top + .8, -2.35), { height: 3.7, width: .63, depth: .47, panels: false })
  for (const x of [0, span]) {
    const gable = [f.at(x, 0, 0), f.at(x, 0, -3.55), f.at(x, top + 2.81, -3.55), f.at(x, top, 0)]
    m.polygon(x ? gable : gable.reverse(), brick ? 'brick' : 'lime')
  }
}

function finish({ map, normalMap, metres }) {
  for (const t of [map, normalMap]) t.repeat.set(1 / metres, 1 / metres)
  return new MeshStandardMaterial({ map, normalMap, roughness: .94, vertexColors: true })
}

export function roomsStreet() {
  const group = new Group(), rooms = createRoomMaterial({ seed: 13 }), m = new F.FacadeMesh({ rooms })
  kinds.forEach((_, i) => front(m, i))
  const kit = F.createFacadeFinishes({ size: 512, brick: 0xad624b, stone: 0xd6c6a9, sash: 0x48392b })
  kit.materials.brick.vertexColors = true
  const lime = finish(plaster({ size: 256, tone: [233, 226, 205] }))
  const shutter = new MeshStandardMaterial({ color: 0x36554c, roughness: .76 })
  group.add(m.bake().toGroup({ ...kit.materials, lime, shutter }))
  const street = buildStructure('road', [{ x: -40, z: 4.08 }, { x: 32, z: 4.08 }],
    { profile: 'street', width: 4.2, sidewalk: 'both', sidewalkPattern: 'slabs', sidewalkWidth: 1.76, crossfall: 0 }, () => -.18)
  const court = new Stonework(), paving = finish(cobbles({ size: 256, tone: [107, 100, 92] }))
  court.cap('paving', [[-58, 8], [48, 8], [48, 76], [-58, 76]], -.18)
  group.add(street.group, court.toGroup({ paving }))
  return {
    group, rooms,
    dispose() {
      group.removeFromParent()
      street.dispose()
      group.traverse(o => o.geometry?.dispose())
      for (const material of [lime, paving]) { material.map.dispose(); material.normalMap.dispose(); material.dispose() }
      shutter.dispose(); kit.dispose(); rooms.dispose()
    }
  }
}
