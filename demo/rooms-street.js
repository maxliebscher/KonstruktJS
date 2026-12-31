import { BufferAttribute, Color, Group, Matrix4, MeshStandardMaterial, Vector3 } from 'three'
import { MeshStandardNodeMaterial, TSL } from 'three/webgpu'
import { buildStructure } from 'konstruktjs'
import * as F from 'konstruktjs/facade'
import { cobbles, plaster, Stonework } from 'konstruktjs/castle'
import { createRoomMaterial } from 'konstruktjs/webgpu'

// Six three-bay fronts. Eight windows and one door each, plus two rooflights.
const kinds = ['medieval', 'renaissance', 'baroque', '19th-century', 'workshop', 'modern']
const wash = [0xe9ddc9, 0xfaf5ef, 0xe3c99e, 0xb0c0b9, 0xdfdad4, 0xe1dfd7]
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
  street: { eye: [1.65, 2.38, Math.sqrt(100 - 4.2 ** 2) - .18], target: [-2.55, 2.38, -.18], fov: 66, lift: .219 },
  fronts: { eye: [-4.2, 5.7, 25.82], target: [-4.2, 5.7, -.18], fov: 60 },
  row: { eye: [-4.2, 5.7, 59.82], target: [-4.2, 5.7, -.18], fov: 27 },
  lead: { eye: [-18.76, 1.75, 2.78], target: [-19.45, 1.81, -.18], fov: 42 },
  tilted: { eye: roofCentre.clone().addScaledVector(roofNormal, 3).toArray(), target: roofCentre.toArray(), fov: 36 }
}

// Follow the arch on the ochre house. On the adjacent facade a stone
// spandrel fills the space between the segmental head and the level hood.
function hood(m, f, o, i, a, b) {
  const head = o.y + o.h
  if (i === 2) {
    const r = o.w / 2, spring = head - r
    const ring = F.planVoussoirs({ s: o.s, y: spring, r0: r + .042, r1: r + .196, count: 9, joint: .006 })
    F.layStones(m, f, ring, { d0: .038, d1: .136, edge: .009, tone: .12, warm: .06 })
    for (const x of [a - .092, b + .092]) F.ledge(m, f, x - .118, x + .118, spring - .084, F.profiles.string(.187, .094))
  } else {
    const w = o.w + .30, y = head + .174
    const arc = F.openingOutline({ ...o, w, h: o.h + .15, rise: o.rise * w / o.w }).slice(2)
    m.slab(f, [...arc, [a - .15, y], [b + .15, y]], 0, .061, 'stone')
    if (o.s === span / 2) F.pediment(m, f, o.s, y, w + .13, .33, { depth: .266, bar: .093 })
    else F.ledge(m, f, a - .212, b + .212, y, F.profiles.cornice(.236, .155))
  }
}

function front(m, i, receivers) {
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
  for (const o of windows) receivers.push({ ...o, x: start + o.s, label: i + 1 })
  m.paint(new Color(wash[i]).toArray(), [i * .53, 0], () => {
    m.face(f, [[0, -.12], [span, -.12], [span, top], [0, top]], brick ? 'brick' : 'lime',
      { holes: [...windows, door].map(F.openingOutline), reveal: .23, revealZone: 'stone' })
  })
  F.surround(m, f, door, { width: .15, depth: .076 })
  F.boardDoor(m, f, door, { leaves: 2, style: i === 0 || i === 4 ? 'boards' : 'panel' })
  if (i === 2 || i === 3) F.ledge(m, f, door.s - .935, door.s + .935, door.y + door.h + .137, F.profiles.cornice(.293, .156))
  m.box(f, door.s - .86, door.s + .86, -.09, .16, -.18, .34, 'plinth')
  for (const [a, b] of [[0, door.s - .85], [door.s + .85, span]]) F.ledge(m, f, a, b, 0, F.profiles.base(.075, .49), 'plinth')
  for (const o of windows) {
    const a = o.s - o.w / 2, b = o.s + o.w / 2
    F.surround(m, f, o, { width: i === 5 ? .074 : .15, depth: brick ? .077 : .096 })
    F.ledge(m, f, a - .21, b + .21, o.y - .16, F.profiles.sill(.267, .154))
    if (i === 0 || i === 1) F.casement(m, f, o, { d: -.145, rows: 1, transom: .7 })
    else F.windowLights(m, f, o, { d: -.15, bars: 0, frameWidth: .068, rows: i === 2 ? [.68] : [] })
    if (i === 0) F.shutters(m, f, o, { style: 'boards', open: [169, 175] })
    if ((i === 2 || i === 3) && o.y > h && o.y < h * 2) hood(m, f, o, i, a, b)
  }
  if (i === 0) for (const x of [.1, 2.86, 5.54, 8.3]) m.box(f, x - .078, x + .078, 0, top, 0, .105, 'wood')
  if (i === 2 || i === 3) F.quoins(m, f, .065, .54, top - .52, { pitch: .47, height: .42, long: .46, short: .3 })
  for (const y of [h, 2 * h]) F.ledge(m, f, 0, span, y, F.profiles.string(.167, .178), i === 0 ? 'wood' : 'stone')
  const rich = i === 2 || i === 3, crown = rich ? .47 : .345
  F.ledge(m, f, 0, span, top - crown, F.profiles.cornice(rich ? .52 : .395, crown))
  if (rich) F.dentils(m, f, .12, span - .12, top - .419, { pitch: i === 2 ? .316 : .425,
    depth: .226, height: .17, width: .127, d: .035 })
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

function finish({ map, normalMap, metres }, strength = 1) {
  for (const t of [map, normalMap]) t.repeat.set(1 / metres, 1 / metres)
  const material = new MeshStandardMaterial({ map, normalMap, roughness: .91, vertexColors: true })
  material.normalScale.setScalar(strength)
  return material
}

function limeWash() {
  const lime = finish(plaster({ size: 256, metres: 2.45, tone: [246, 245, 240] }), .22)
  // Leave the fine trowel relief, knock back the stains in the colour wash.
  const pixels = lime.map.image.data
  for (let k = 0; k < pixels.length; k += 4) for (let i = 0; i < 3; i++)
    pixels[k + i] = 179 + pixels[k + i] * .222
  return lime
}

// Keep the shadow under the hanging mouldings and in the door panels even
// on the fallback backend. The library has already split the hard edges.
function shadeTrim(mesh, door) {
  const { position, normal, color } = mesh.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i)
    const recess = door ? (z < -.164 ? .55 : 1) : 1 + .35 * Math.max(-1, Math.min(0, z / .18))
    const light = recess * (.89 + .11 * Math.abs(normal.getZ(i)) + .33 * Math.min(0, normal.getY(i)))
    color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light)
  }
}

// Address the nearest opening once, on existing reveal, sill and sidewalk
// vertices. The material varies the light with the window's own uniforms.
function receiver(geometry, windows, pavement) {
  const { position: p, normal: n } = geometry.attributes
  const attr = new BufferAttribute(new Float32Array(p.count * 3), 3)
  const ground = windows.filter(o => o.y < 1)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    if (pavement ? z > 2.1 || z < 0 || n.getY(i) < .4 : z < -.24 || z > .29) continue
    let best = 0
    for (const o of pavement ? ground : windows) {
      const dx = Math.abs(x - o.x)
      if (dx > o.w / 2 + (pavement ? .83 : .24)) continue
      let weight
      if (pavement) {
        const across = dx / (o.w * .38 + .18 * z)
        weight = .045 * Math.exp(-across * across - ((z - .74) / .86) ** 2)
      } else {
        const above = y - o.y
        if (above < -.17 || above > o.h + .1) continue
        const reach = 1 / (1 + 11 * (z + .18) ** 2 + .75 * above * above)
        const inward = Math.max(0, n.getY(i), 1 - Math.abs(n.getZ(i)) - Math.abs(n.getY(i)))
        weight = (.023 + .095 * inward) * reach
      }
      if (weight > best) { attr.setXYZ(i, o.roomId, o.label, weight); best = weight }
    }
  }
  geometry.setAttribute('roomSpill', attr)
}

export function roomsStreet({ spill = true } = {}) {
  const group = new Group(), rooms = createRoomMaterial({ seed: 13 }), m = new F.FacadeMesh({ rooms })
  const windows = []
  kinds.forEach((_, i) => front(m, i, windows))
  const kit = F.createFacadeFinishes({ size: 512, brick: 0x86594f, mortar: 0x9d9386, stone: 0xd1c6b4,
    plinth: 0xa59c8d, sash: 0x564738, wood: 0x805f45, slate: 0x626e79, variation: .48 })
  kit.materials.brick.vertexColors = kit.materials.stone.vertexColors = kit.materials.wood.vertexColors = true
  kit.materials.brick.normalScale.setScalar(.54)
  kit.materials.stone.normalScale.setScalar(.49)
  const lime = limeWash(), shutter = new MeshStandardMaterial({ color: 0x36554c, roughness: .76 })
  const fronts = m.bake().toGroup({ ...kit.materials, lime, shutter })
  shadeTrim(fronts.getObjectByName('stone'), false)
  shadeTrim(fronts.getObjectByName('wood'), true)
  const street = buildStructure('road', [{ x: -38, z: 4.08 }, { x: 30, z: 4.08 }],
    { profile: 'street', width: 4.2, sidewalk: 'both', sidewalkPattern: 'slabs', sidewalkWidth: 1.76,
      crossfall: .02, kerbHeight: .15, blockLength: 1.18 }, () => -.18)
  const court = new Stonework(), paving = finish(cobbles({ size: 256, metres: 2.22, cells: 14, tone: [182, 180, 176] }), .46)
  paving.vertexColors = false
  const stones = paving.map.image.data
  for (let i = 0; i < stones.length; i++) if (i % 4 !== 3) stones[i] = 38 + stones[i] * .83
  court.cap('paving', [[-58, 8], [48, 8], [48, 76], [-58, 76]], -.18)
  group.add(fronts, street.group, court.toGroup({ paving }))

  // Road and court share their cobble maps. Keep the existing kerb, gutter
  // and cut flags, including their own vertex colours, in the same mesh.
  const road = street.group.getObjectByName('stone'), lane = new MeshStandardNodeMaterial().copy(road.material)
  const { position, uv } = road.geometry.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i), position.getZ(i))
  const { positionLocal, texture, vec2, vec3, mix, step, normalMap } = TSL
  const band = step(positionLocal.z.sub(4.08).abs(), 2.1)
  // The road mesh carries the default street colour (about .08 linear).
  lane.colorNode = mix(vec3(1), texture(paving.map).rgb.mul(12), band)
  lane.normalNode = normalMap(texture(paving.normalMap), vec2(band.mul(.55)))
  road.material = lane
  const models = [lane]
  if (spill) {
    for (const mesh of [fronts.getObjectByName('stone'), fronts.getObjectByName('sash'), road]) {
      receiver(mesh.geometry, windows, mesh === road)
      if (mesh !== road) {
        mesh.material = new MeshStandardNodeMaterial().copy(mesh.material)
        models.push(mesh.material)
      }
      mesh.material.emissiveNode = rooms.spillNode
    }
  }

  return {
    group, rooms,
    dispose() {
      group.removeFromParent()
      street.dispose()
      group.traverse(o => o.geometry?.dispose())
      for (const material of models) material.dispose()
      for (const material of [lime, paving]) { material.map.dispose(); material.normalMap.dispose(); material.dispose() }
      shutter.dispose(); kit.dispose(); rooms.dispose()
    }
  }
}
