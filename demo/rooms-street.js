import { BufferAttribute, Color, Group, MeshStandardNodeMaterial, Vector3 } from 'three/webgpu'
import { TileRoof } from 'konstruktjs/roof'
import * as F from 'konstruktjs/facade'
import { strut } from '../src/workshop/mill-parts.js'
import { cover, roofFrame, slateCover } from './rooms-roof.js'
import { lane } from './rooms-lane.js'
import { streetFinishes } from './rooms-finishes.js'
import { createRoomMaterial } from 'konstruktjs/webgpu'

// Six three-bay fronts. Eight windows and one door each, plus two rooflights.
const kinds = ['medieval', 'renaissance', 'baroque', '19th-century', 'workshop', 'modern']
const wash = [0xe9ddc9, 0xfaf5ef, 0xe3c99e, 0xb0c0b9, 0xdfdad4, 0xe1dfd7]
const storey = [2.91, 3.36, 3.68, 3.51, 3.29, 3.12]
const span = 8.4, roof = roofFrame(span / 2, storey[4] * 3, .395)
const roofCentre = new Vector3(5.8, 2.12, -.18).applyMatrix4(roof)
const roofNormal = new Vector3(0, 0, 1).transformDirection(roof)
const focus = [0, 1.94, -.18]
export const views = {
  near: { eye: [0, 1.94, 2.82], target: focus, fov: 50, lift: -.02 },
  left: { eye: [-1.94, 1.94, 2.82], target: focus, fov: 35 },
  right: { eye: [1.94, 1.94, 2.82], target: focus, fov: 35 },
  street: { eye: [1.65, 2.38, Math.sqrt(100 - 4.2 ** 2) - .18], target: [-2.55, 2.38, -.18], fov: 66, lift: .219 },
  fronts: { eye: [-4.2, 5.7, 25.82], target: [-4.2, 5.7, -.18], fov: 60 },
  row: { eye: [-4.2, 5.7, 59.82], target: [-4.2, 5.7, -.18], fov: 27 },
  lead: { eye: [-18.76, 1.75, 2.78], target: [-19.45, 1.81, -.18], fov: 49, lift: .055 },
  tilted: { eye: roofCentre.clone().addScaledVector(roofNormal, 3).toArray(), target: roofCentre.toArray(), fov: 43 }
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

// The door builder cuts the stiles, rails and panels below the fanlight.
function entry(m, f, o, i) {
  const a = o.s - o.w / 2, b = a + o.w, w = o.w / 2, y = o.y + .041
  const head = o.y + o.h, split = Math.min(head - .245, y + 2.26), h = split - y - .045
  const plank = i === 0 || i === 4, d = -.114
  F.surround(m, f, o, { width: .15, depth: .076 })
  F.boardDoor(m, f, { ...o, y, h }, { d, leaves: 2, style: plank ? 'boards' : 'panel', iron: plank ? 'iron' : 'gilt' })
  m.box(f, o.s - .022, o.s + .022, y, y + h, d + .022, d + .041, 'wood')
  m.box(f, a, b, y + h, split + .012, d - .056, d + .047, 'wood')
  for (const sign of [-1, 1]) {
    const edge = sign > 0 ? b : a
    for (const t of [.16, .84]) {
      const pin = edge - sign * .027, mid = y + t * h
      m.lathe(f.at(pin, mid, d + .051).toArray(), [[.02, -.066], [.02, .066]], 'iron', { sides: 8 })
      F.ironStrap(m, f, [[pin, mid], [pin - sign * (plank ? .43 : .181), mid]],
        { width: .037, depth: .009, d: d + (plank ? .051 : .029) })
    }
    if (plank) continue
    for (const [low, high] of [[.102, .45 * h], [.45 * h + .102, h - .102]]) {
      const x = sign > 0 ? o.s : a
      const panel = [[x + .085, y + low], [x + w - .085, y + low],
        [x + w - .085, y + high], [x + .085, y + high]]
      m.strip(f, panel, [[0, d + .019], [.016, d + .032], [.029, d + .032], [.047, d + .009]], 'wood', { closed: true })
    }
  }
  // Clip the view of a full-height hall to the glass above the door.
  // Keep the eye level and the scale of the bars in step with the windows.
  const fan = { s: o.s, y: split, w: o.w, h: head - split, roomKind: kinds[i], roomId: 69 + i }
  const glass = m.zone(m.rooms), first = glass.roomPane?.length ?? 0
  F.windowLights(m, f, fan, { sash: 'wood', frameWidth: .041, d, bars: 0, uprights: 2 })
  const visible = fan.h / (head - .93)
  for (let j = first + 1; j < glass.roomPane.length; j += 4)
    glass.roomPane[j] = 1 - (1 - glass.roomPane[j]) * visible
  m.box(f, a - .16, b + .16, -.09, o.y, -.18, .365, 'plinth')
  m.box(f, a - .022, b + .022, o.y, y, -.21, .134, 'stone')
  m.box(f, a + .04, b - .04, y, y + .009, -.047, -.018, 'gilt')
  if (i === 2 || i === 3) F.ledge(m, f, a - .24, b + .24, head + .137, F.profiles.cornice(.293, .156))
}

// The beams meet at the edges of the bays. Cut each diagonal against
// its post and rail with the same strut cutter as the mill buildings.
function frameHouse(m, f, h) {
  const posts = [.097, 2.875, 5.525, 8.303], half = .084
  const beam = (a, b, y, top, depth) => {
    const horizontal = b - a > top - y
    const z = m.zone('beam'), first = z.position.length
    m.box(f, a, b, y, top, -.018, depth, 'beam')
    grainAxis(z, first, horizontal ? 1 : 0, horizontal ? 0 : 1)
  }
  for (const x of posts) beam(x - half, x + half, .48, h * 3 - .31, .127)
  for (let bay = 0; bay < 3; bay++) for (let floor = 0; floor < 3; floor++) {
    const a = posts[bay] + half, b = posts[bay + 1] - half, y = floor * h
    const at = [1.55, 4.2, 6.85][bay]
    const door = bay === 0 && floor === 0
    const foot = y + (floor ? .118 : .49), head = y + 2.504
    if (floor) beam(a, b, y - .061, foot, .119)
    beam(a, b, head, head + .102, .116)
    for (const side of [-1, 1]) {
      const x = at + side * (door ? .9 : .746)
      beam(x - .052, x + .052, foot, head, .095)
      const left = side < 0 ? a : x + .052, right = side < 0 ? x - .052 : b
      const bottom = foot + .012, top = head - .017
      const u = side < 0 ? left : right, v = side < 0 ? right : left
      const outline = strut([u, bottom], [v, top], .092, [left, right, foot, head])
      const z = m.zone('beam'), first = z.position.length
      m.slab(f, outline, 0, .082, 'beam')
      const l = Math.hypot(v - u, top - bottom)
      grainAxis(z, first, (v - u) / l, (top - bottom) / l)
    }
    if (!door) beam(at - .694, at + .694, y + .637, y + .763, .109)
  }
}

function grainAxis({ position, uv }, first, dx, dy) {
  for (let i = first; i < position.length; i += 3) {
    const x = position[i], y = position[i + 1], j = 2 * i / 3
    uv[j] = x * dx + y * dy
    uv[j + 1] = y * dx - x * dy + position[i + 2] * .38
  }
}

// U follows the timber. Turn vertical boards in their own face coordinates,
// which also works for a shutter or a casement swung away from the wall.
function orientBoards(mesh) {
  const { uv } = mesh.geometry.attributes
  const t = uv.array
  const extent = i => Math.max(t[i], t[i + 2], t[i + 4]) - Math.min(t[i], t[i + 2], t[i + 4])
  for (let i = 0; i < t.length; i += 6) {
    if (extent(i + 1) > extent(i))
      for (let j = i; j < i + 6; j += 2) uv.setXY(j / 2, t[j + 1], t[j])
    // Both triangles of a rectangular board share the same short edge.
    // Start the cut at a different point in the grain on the next board.
    const along = Math.sin(Math.min(t[i + 1], t[i + 3], t[i + 5]) * 37.7)
    for (let j = i; j < i + 6; j += 2) t[j] += along
  }
}

// Concentric radial joints start at the outer edge of the stone arch.
function brickArch(m, f, o) {
  const w = o.w + .30, rise = o.rise * w / o.w
  const r = (w * w / 4 + rise * rise) / (2 * rise), t = Math.asin(w / 2 / r)
  const y = o.y + o.h + .15 - r, from = Math.PI / 2 + t, to = Math.PI / 2 - t
  const course = F.planVoussoirs({ s: o.s, y, r0: r + .005, r1: r + .197, from, to,
    count: w > 2 ? 23 : 19, joint: .009, seed: o.roomId })
  m.face(f, [...F.arc(o.s, y, r, from, to, 36), ...F.arc(o.s, y, r + .199, to, from, 36)], 'mortar', { d: .011 })
  for (const stone of course) {
    const value = .71 + stone.tone * .55
    m.paint([value, value * (.79 + stone.warm * .36), value * .91], [stone.warm, stone.tone], () => {
      m.slab(f, stone.outline, .011, .041 + stone.wild * .006, 'rubbed')
    })
  }
}

function front(m, tiles, i, receivers) {
  const start = (i - 3.5) * span, f = new F.Frame([start, 0], [start + span, 0])
  const h = storey[i], top = h * 3, windows = [], brick = i === 1 || i === 4
  const door = { s: i % 2 ? 6.85 : 1.55, w: 1.39, h: h - .64, y: .16 }
  for (let floor = 0; floor < 3; floor++) for (const s of [1.55, 4.2, 6.85]) {
    if (floor === 0 && s === door.s) continue
    const w = [1.08, 1.42, 1.43, 1.56, 1.86, 1.97][i]
    const head = i === 2 && floor === 1 ? 'round' : brick || i === 3 ? 'segment' : 'flat'
    windows.push({ s, y: floor * h + .93, w, h: h - 1.5, head, rise: .19, n: head === 'round' ? 42 : 26,
      roomKind: kinds[i],
      roomId: 19 + i * 8 + windows.length })
  }
  for (const o of windows) receivers.push({ ...o, x: start + o.s, label: i + 1 })
  m.paint(new Color(wash[i]).toArray(), [i * .53, 0], () => {
    m.face(f, [[0, -.12], [span, -.12], [span, top], [0, top]], brick ? 'brick' : 'lime',
      { holes: [...windows, door].map(F.openingOutline), reveal: .23, revealZone: 'stone' })
  })
  entry(m, f, door, i)
  for (const [a, b] of [[0, door.s - .85], [door.s + .85, span]]) F.ledge(m, f, a, b, 0, F.profiles.base(.075, .49), 'plinth')
  for (const o of windows) {
    const a = o.s - o.w / 2, b = o.s + o.w / 2
    F.surround(m, f, o, { width: i === 5 ? .074 : .15, depth: brick ? .077 : .096 })
    F.ledge(m, f, a - .21, b + .21, o.y - .16, F.profiles.sill(.267, .154))
    if (brick) brickArch(m, f, o)
    const open = o.roomId === 30
    if (i === 0 || i === 1) F.casement(m, f, o, { d: -.145, rows: 1, transom: .7, open: open ? 58 : 0 })
    else F.windowLights(m, f, o, { d: -.15, bars: 0, frameWidth: .068, rows: i === 2 ? [.68] : [] })
    if (i === 0 || open) F.shutters(m, f, o, { style: 'boards', d: .145,
      open: open ? [132, 153] : [124 + o.roomId * 27 % 50, 133 + o.roomId * 17 % 42] })
    if ((i === 2 || i === 3) && o.y > h && o.y < h * 2) hood(m, f, o, i, a, b)
  }
  if (i === 0) frameHouse(m, f, h)
  if (i === 2 || i === 3) F.quoins(m, f, .065, .54, top - .52, { pitch: .47, height: .42, long: .46, short: .3 })
  if (i) for (const y of [h, 2 * h]) F.ledge(m, f, 0, span, y, F.profiles.string(.167, .178))
  const rich = i === 2 || i === 3, crown = rich ? .47 : .345
  F.ledge(m, f, 0, span, top - crown, F.profiles.cornice(rich ? .52 : .395, crown))
  if (rich) F.dentils(m, f, .12, span - .12, top - .419, { pitch: i === 2 ? .316 : .425,
    depth: .226, height: .17, width: .127, d: .035 })
  cover(m, tiles, f, i, h, rich ? .52 : .395)
}

// Keep the shadow under the hanging mouldings and in the door panels even
// on the fallback backend. The library has already split the hard edges.
function shadeTrim(mesh, door) {
  const { position, normal, color } = mesh.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i)
    const recess = door ? (z < -.099 ? .62 : 1) : 1 + .35 * Math.max(-1, Math.min(0, z / .18))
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

export function roomsStreet({ spill = true, props, coat } = {}) {
  const group = new Group(), rooms = createRoomMaterial({ seed: 13 }), m = new F.FacadeMesh({ rooms })
  const windows = [], tiles = new TileRoof({ detail: 'low' })
  kinds.forEach((_, i) => front(m, tiles, i, windows))
  const { materials, setCourses, ready, dispose } = streetFinishes(windows, coat)
  const fronts = m.bake().toGroup(materials)
  // Only projecting parts need space in the sun shadow map. Glazing,
  // recessed joinery, lock plates and thin mortar beds still receive it.
  for (const mesh of fronts.children) {
    if (['glass', 'room', 'sash', 'gilt', 'iron', 'mortar'].includes(mesh.name)) mesh.castShadow = false
  }
  shadeTrim(fronts.getObjectByName('stone'), false)
  shadeTrim(fronts.getObjectByName('wood'), true)
  for (const name of ['wood', 'sash', 'shutter']) orientBoards(fronts.getObjectByName(name))
  const covering = slateCover(tiles, materials)
  // Each slate already has a dark head beneath the lap. Keep individual
  // slates and their hidden backs out of the street's cached shadow map.
  covering.traverse(o => { o.castShadow = false })
  const receive = spill ? (g, pavement) => receiver(g, windows, pavement) : null
  const road = lane({ finishes: materials, rooms, receive })
  function placeProps(scene) {
    setCourses(scene.userData.courses)
    road.placeProps(scene)
  }
  if (props) placeProps(props)
  group.add(fronts, covering, road.group)
  const models = []
  if (receive) for (const name of ['stone', 'sash']) {
    const mesh = fronts.getObjectByName(name)
    receive(mesh.geometry, false)
    mesh.material = new MeshStandardNodeMaterial().copy(mesh.material)
    mesh.material.emissiveNode = rooms.spillNode
    models.push(mesh.material)
  }
  return {
    group, rooms, lamp: road.lamp, placeProps, ready,
    dispose() {
      group.removeFromParent()
      road.dispose()
      group.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose() })
      for (const material of models) material.dispose()
      dispose(); rooms.dispose()
    }
  }
}
