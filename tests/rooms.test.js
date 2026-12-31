import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  BackSide, BatchedMesh, Box3, BoxGeometry, Color, CubeTexture, DataTexture, DirectionalLight,
  Group, HemisphereLight, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry,
  PointLight, Raycaster, Scene, Vector2, Vector3
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { TSL, WebGPURenderer } from 'three/webgpu'
import { createRoomMaterial } from 'konstruktjs/webgpu'
import { Worker as Thread } from 'node:worker_threads'
import { casement, FacadeMesh, Frame, windowLights } from 'konstruktjs/facade'
import { logHouse } from 'konstruktjs/loghouse'
import { planeMap, polygonTower, ridgedHouse, Stonework } from 'konstruktjs/castle'
import { paneFrame, roomRay } from '../src/rooms/ray.js'
import { reflectedSky } from '../src/rooms/material.js'
import { flames, layers, size } from '../src/rooms/panels.js'
import { roomPanels } from '../src/rooms/texture.js'
import { loadRoomPanels, paintRoomPanels } from 'konstruktjs/rooms'
import { Relief } from '../src/rooms/relief.js'
import { instanceStep, roomKinds } from '../src/rooms/pane.js'
import { roomsStreet, views } from '../demo/rooms-street.js'
import { makeCoat } from '../demo/rooms-plaster.js'
import { roofFrame } from '../demo/rooms-roof.js'

// Evaluate the actual TSL ray expressions with numbers and Three vectors.
// The reference is independent: cast from the camera through a real pane
// and intersect the triangles on the *inside* of a room-sized BoxGeometry.
const cpu = {
  abs: Math.abs, min: Math.min, max: Math.max, sign: Math.sign,
  step: (a, b) => Number(b >= a), add: (a, b) => a + b, div: (a, b) => a / b,
  sub: (a, b) => a.isVector3 ? a.clone().sub(b) : a - b,
  mul: (a, b) => a.isVector3 ? a.clone().multiplyScalar(b) : a * b,
  normalize: v => v.clone().normalize(), length: v => v.length(),
  dot: (a, b) => a.dot(b), cross: (a, b) => a.clone().cross(b)
}
// Box vertices and instance transforms are stored as float32. Allow 2 μm.
const close = (a, b, e = 2e-6) => assert.ok(Math.abs(a - b) < e, a + ' expected ' + b)

test('the material ray hits the same five faces and layers as boxes behind tilted, scaled panes', () => {
  const surfaces = new Set(), camera = new PerspectiveCamera(50, 16 / 9, .01, 200)
  const caster = new Raycaster(), coords = new Vector2()
  let rays = 0, hidden = 0, visible = 0
  for (const [w, h, depth, pitch, yaw, roll, skew] of [
    [1, 1, 3.8, 0, 0, 0], [.51, 2.45, 4.12, .43, .83, -.29],
    [3.4, .67, 2.5, -1.14, -.86, .4], [1.32, 1.8, 5.2, .62, 2.83, .91],
    [1.55, 1.22, 3.87, .35, -.94, .72, .38]
  ]) {
    const width = w + 2.4, sill = .78, height = h + 1.25, root = new Group()
    root.rotation.set(pitch, yaw, roll)
    root.position.set(12.54, 4.52, -7.11)
    if (skew) {
      root.updateMatrix()
      root.matrixAutoUpdate = false
      root.matrix.multiply(new Matrix4().makeBasis(new Vector3(Math.sqrt(1 - skew * skew), skew, 0),
        new Vector3(0, 1, 0), new Vector3(0, 0, 1)))
    }
    const pane = new InstancedMesh(new PlaneGeometry(), new MeshBasicMaterial(), 1)
    pane.setMatrixAt(0, new Matrix4().makeScale(w, h, 1))
    const box = new Mesh(new BoxGeometry(width, height, depth), new MeshBasicMaterial({ side: BackSide }))
    box.position.set(0, (height - h) / 2 - sill, -depth / 2)
    root.add(pane, box)
    root.updateMatrixWorld(true)
    camera.up.set(0, 1, 0).applyQuaternion(root.quaternion)
    const world = (x, y, z) => root.localToWorld(new Vector3(x, y, z))
    for (const z of [3, 10, 60]) for (const offset of [-4, -1.5, 0, 1.5, 4]) for (const rise of [-3, 0, 3]) {
      camera.position.copy(world(offset, rise, z))
      camera.lookAt(root.position)
      camera.updateMatrixWorld(true)
      for (const u of [.09, .27, .5, .82, .93]) for (const v of [.08, .5, .92]) {
        const target = world((u - .5) * w, (v - .5) * h, 0).project(camera)
        const probe = (dx, dy) => {
          caster.setFromCamera(coords.set(target.x + dx / 960, target.y + dy / 540), camera)
          const hit = caster.intersectObject(pane)[0]
          assert.ok(hit, 'the neighbouring ray must reach the pane')
          return { uv: hit.uv, p: hit.point.applyMatrix4(camera.matrixWorldInverse) }
        }
        const x = probe(.1, 0), y = probe(0, -.1), centre = probe(0, 0)
        const frame = paneFrame(cpu, x.p.sub(centre.p), y.p.sub(centre.p), x.uv.sub(centre.uv), y.uv.sub(centre.uv))
        close(frame.width, w); close(frame.height, h)
        const view = centre.p.negate().normalize()
        const ray = roomRay(cpu, frame, view, centre.uv, width, sill, height, depth)
        const ref = caster.intersectObject(box)[0]
        assert.ok(ref)
        surfaces.add(ref.face.normal.toArray().map(Math.round).join(','))
        const local = box.worldToLocal(ref.point)
        close(ray.x, local.x); close(ray.y, local.y + height / 2); close(ray.z, depth / 2 - local.z)
        for (const layer of [.105, depth * .44]) {
          const p = ray.at(layer)
          const inside = Math.abs(p.x) < width / 2 && p.y > 0 && p.y < height
          assert.ok(inside === (layer < ray.z))
          if (inside) visible++
          else hidden++
        }
        rays++
      }
    }
    pane.dispose(); pane.geometry.dispose(); pane.material.dispose(); box.geometry.dispose(); box.material.dispose()
  }
  assert.ok(rays === 3375)
  assert.ok(surfaces.size === 5 && !surfaces.has('0,0,1'), [...surfaces].join(' / '))
  assert.ok(hidden > 0 && visible > hidden)
})

test('parallel rays and grazing views remain finite and hit the nearest plane', () => {
  const f = { width: .3, height: 2, right: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0), normal: new Vector3(0, 0, 1) }
  const hit = v => roomRay(cpu, f, v.normalize(), new Vector2(.5, .5), 3, 1, 4, 5)
  close(hit(new Vector3(0, 0, 1)).z, 5)
  close(hit(new Vector3(-1, 0, 0)).x, 1.5)
  close(hit(new Vector3(0, 1, 1e-6)).y, 0)
  close(hit(new Vector3(0, -1, 1e-6)).y, 4)
})

const plain = new MeshBasicMaterial(), finishes = new Proxy({}, { get: () => plain })
const triangles = group => group.children.reduce((sum, { geometry: g, count = 1 }) => sum + (g.index ?? g.attributes.position).count * count / 3, 0)
function paneBatch(group, rooms) {
  const meshes = group.children.filter(m => m.material === rooms)
  assert.ok(meshes.length === 1)
  const mesh = meshes[0], attr = mesh.geometry.attributes.roomPane
  assert.ok(attr.itemSize === 4 && attr.count === mesh.geometry.attributes.position.count)
  assert.ok(attr.array.every(Number.isFinite))
  return mesh
}
function compare(build, rooms) {
  const old = build(), next = build(rooms)
  assert.ok(old.children.every(m => m.material === plain && !m.geometry.hasAttribute('roomPane')))
  assert.ok(triangles(next) <= triangles(old) && next.children.length <= old.children.length)
  const mesh = paneBatch(next, rooms)
  for (const m of [...old.children, ...next.children]) m.geometry.dispose()
  return mesh
}

test('stone lights, transoms, arches and open casements keep one continuous room per opening', () => {
  const rooms = createRoomMaterial(), f = new Frame([3, -2], [3, -12], .7)
  const build = rooms => {
    const m = new FacadeMesh({ rooms })
    m.paint([.6, .7, .8], [41, -96], () => {
      windowLights(m, f, { s: 2, y: 1, w: 1.4, h: 2, head: 'round', roomId: 7 }, { cols: 2, rows: [.67] })
      casement(m, f, { s: 5, y: 1, w: 1.4, h: 2, roomId: 8, roomKind: 'workshop' }, { wings: 3 })
      casement(m, f, { s: 8, y: 1, w: 1.4, h: 2, roomId: 9 }, { open: 75 })
    })
    return m.toGroup(finishes, { scale: 2.3 })
  }
  const { position: p, roomPane: a } = compare(build, rooms).geometry.attributes
  const ids = new Set()
  for (let i = 0; i < a.count; i++) {
    const id = a.getZ(i)
    ids.add(id)
    close(a.getX(i), (-p.getZ(i) / 2.3 - 2 - (id - 7) * 3 - 2) / 1.4 + .5, 1e-6)
    close(a.getY(i), (p.getY(i) / 2.3 - 1.7) / 2, 1e-6)
    if (id === 8) assert.ok(a.getW(i) === 5)
    if (id === 9) assert.ok(a.getW(i) < 0 && p.getX(i) / 2.3 < 2.3)
  }
  assert.ok(ids.size === 3)
  rooms.dispose()
})

test('a turned log house and a castle range use their existing batches and preserve doors', () => {
  const rooms = createRoomMaterial()
  const log = compare(rooms => {
    const m = new FacadeMesh()
    logHouse(m, { rooms, turn: .39, openings: { front: [{ s: 2, y: 1.2, w: .82, h: .6 }],
      left: [{ s: 1, y: 0, w: .86, h: 1.85, door: true }] } })
    return m.toGroup(finishes)
  }, rooms)
  assert.ok(log.name === 'window' && log.geometry.attributes.position.count === 6)
  const castle = compare(rooms => {
    const s = new Stonework({ rooms })
    s.shift = -163
    const windows = [{ u: 2, v: 1, w: 1, h: 2, back: 'glass', lights: 2, head: 'pointed' },
      { u: 4, v: 0, w: 1, h: 2, back: 'door' }, { u: 6, v: 1, w: 1, h: 2, back: 'glass', head: 'segment' }]
    ridgedHouse(s, { quad: [[0, 0], [8, 0], [8, 5], [0, 5]], base: -.2, foot: 0, eaves: 4, openings: { 0: windows } })
    polygonTower(s, { outline: [[10, 0], [18, 0], [18, 8], [10, 8]], base: -1, top: 12, sides: [windows] })
    return s.toGroup(finishes)
  }, rooms)
  const { position, roomPane } = castle.geometry.attributes
  const ids = new Set()
  for (let i = 0; i < roomPane.count; i++) {
    const x = position.getX(i) % 10, y = position.getY(i)
    close(roomPane.getX(i), (x < 4 ? 2 : 6) - x + .5, 2e-6)
    close(roomPane.getY(i), (y - 1) / 2, 2e-6)
    ids.add(roomPane.getZ(i))
  }
  assert.ok(ids.size === 4 && castle.geometry.index)
  rooms.dispose()
})

test('opening or recessing a casement keeps the same room and bad metadata cannot shift later panes', () => {
  const rooms = createRoomMaterial(), f = new Frame([1, 4], [6, 2])
  const o = { s: 2, y: 1, w: 1.25, h: 1.6 }
  const ids = new Set()
  for (const open of [0, 30, 80]) {
    const m = new FacadeMesh({ rooms })
    for (const bad of [{ roomId: -1 }, { roomId: .1 }, { roomId: 16777216 }, { roomKind: 'unknown' }])
      assert.throws(() => windowLights(m, f, { ...o, ...bad }), RangeError)
    assert.ok(m.triangles === 0)
    casement(m, f, o, { open, d: -.1 - open / 1000 })
    const group = m.toGroup(finishes), a = paneBatch(group, rooms).geometry.attributes.roomPane
    for (let i = 0; i < a.count; i++) {
      ids.add(a.getZ(i))
      assert.ok((a.getW(i) < 0) === (open > 0))
    }
    group.children.forEach(m => m.geometry.dispose())
  }
  assert.ok(ids.size === 1)
  rooms.dispose()
})

test('castle glass quads and cut, sloping window backs keep separate material attributes', () => {
  const rooms = createRoomMaterial(), s = new Stonework({ rooms }), wall = planeMap([0, 0], [8, 0], { slope: .2 })
  s.quad('glass', [[0, 1, 1], [1, 1, 1], [1, 2, 1], [0, 2, 1]], [[0, 0], [1, 0], [1, 1], [0, 1]])
  s.cut = x => 2.8 + .1 * x
  const o = { u: 3, v: 1, w: 1.6, h: 2, head: 'round', back: 'glass' }
  s.panel('stone', wall, 0, 8, 0, 4, { openings: [o] })
  const group = s.toGroup(finishes), mesh = paneBatch(group, rooms)
  const glass = group.getObjectByName('glass')
  assert.ok(glass.material === plain && !glass.geometry.hasAttribute('roomPane') && glass.geometry.index.count === 6)
  const { position: p, roomPane: a } = mesh.geometry.attributes
  assert.ok(a.count > 4)
  for (let i = 0; i < a.count; i++) {
    close(a.getX(i), (o.u - p.getX(i)) / o.w + .5)
    close(a.getY(i), (p.getY(i) - .2 * p.getX(i) - o.v) / o.h)
  }
  group.children.forEach(m => m.geometry.dispose())
  rooms.dispose()
})

test('2048 windows have one indexed glass draw and no added triangles', () => {
  const rooms = createRoomMaterial(), s = new Stonework({ rooms })
  const openings = Array.from({ length: 64 }, (_, i) => ({ u: i * 2 + 1, v: 1, w: 1.2, h: 1.65, back: 'glass' }))
  for (let i = 0; i < 32; i++) s.panel('stone', planeMap([0, i * 6], [128, i * 6]), 0, 128, 0, 4, { openings })
  const group = s.toGroup(finishes), pane = paneBatch(group, rooms)
  assert.ok(group.children.length === 2 && pane.geometry.index.count === 2048 * 6)
  const a = pane.geometry.attributes.roomPane, ids = new Set()
  for (let i = 0; i < a.count; i += 4) ids.add(a.getZ(i))
  assert.ok(ids.size > 2000)
  group.children.forEach(m => m.geometry.dispose())
  rooms.dispose()
})

test('repeating or baking a facade preserves coordinates and gives every copy its own address', () => {
  const rooms = createRoomMaterial(), m = new FacadeMesh({ rooms })
  const f = new Frame([-1, 0], [1, 0])
  const part = q => windowLights(q, f, { s: 1, y: 1, w: 1, h: 1.5, roomId: 21 })
  for (let i = 0; i < 7; i++) m.repeat('bay', part, new Matrix4().makeRotationX(.4).setPosition(2 * i, 0, 0))
  const instanced = m.toGroup(finishes), mesh = paneBatch(instanced, rooms)
  assert.ok(mesh.isInstancedMesh && mesh.count === 7)
  const baked = m.bake().toGroup(finishes), a = paneBatch(baked, rooms).geometry.attributes.roomPane
  assert.ok(a.count === 42)
  for (let i = 0; i < a.count; i++) {
    close(a.getX(i), mesh.geometry.attributes.roomPane.getX(i % 6))
    close(a.getY(i), mesh.geometry.attributes.roomPane.getY(i % 6))
    assert.ok(a.getZ(i) === ((21 + Math.floor(i / 6) * instanceStep) & 0xffffff))
  }
  for (const m of [...instanced.children, ...baked.children]) { m.geometry.dispose(); m.dispose?.() }
  rooms.dispose()
})

async function streetAsset() {
  const data = await readFile(new URL('../demo/rooms-props.glb', import.meta.url))
  return new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '')
}

const luminance = c => .2126 * c.r + .7152 * c.g + .0722 * c.b

test('the street asset matches the pinned generators and contains complete courses and sky samples', async () => {
  const { asset, scene } = await streetAsset()
  const { devDependencies } = JSON.parse(await readFile(new URL('../package.json', import.meta.url)))
  for (const name of ['alltagjs', 'allweatherjs', 'groundsjs', 'weedsjs']) {
    assert.ok(asset.extras[name] === devDependencies[name] && /[0-9a-f]{40}$/.test(devDependencies[name]))
  }
  const { courses, sky } = scene.userData
  assert.ok(courses.length === 24 && sky.length === 3)
  for (const row of courses) {
    assert.ok(row.length % 2 === 0 && row.at(-2) === 1024)
    for (let k = 0; k < row.length; k += 2) {
      const length = row[k] - (row[k - 2] ?? 0)
      assert.ok(length > 0 && length < 32 && row[k + 1] > 0 && row[k + 1] <= 0xffffff)
    }
  }
  for (const row of sky) {
    const [night, dusk, day] = row.map(hex => luminance(new Color(hex)))
    assert.ok(row.length === 3 && night < dusk && dusk < day)
  }
  scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose() } })
})

test('the street study frames the same sill while passing, a leaded light and a tilted rooflight', async () => {
  const fields = makeCoat()
  const { group, rooms, dispose, placeProps, ready } = roomsStreet({ coat: Promise.resolve(fields) })
  try {
    await ready
    const sources = new Set()
    group.getObjectByName('lime').material.colorNode.traverse(n => {
      if (n.value?.isTexture) sources.add(n.value.image.data)
    })
    assert.ok(fields.every(data => sources.has(data)))
    placeProps((await streetAsset()).scene)
    group.updateMatrixWorld(true)
    const panes = []
    group.traverse(o => { if (o.material === rooms) panes.push(o) })
    assert.ok(panes.length === 1)
    const a = panes[0].geometry.attributes.roomPane, ids = new Set(), kinds = new Set(), open = new Set(), fans = new Set()
    for (let i = 0; i < a.count; i++) {
      const label = a.getW(i)
      if (label < 0) open.add(a.getZ(i))
      if (a.getZ(i) >= 69) {
        fans.add(a.getZ(i))
        assert.ok(a.getY(i) > .67 && a.getY(i) <= 1)
        continue
      }
      ids.add(a.getZ(i)); kinds.add(label < 0 ? -label - 1 : label)
    }
    assert.ok(ids.size === 50 && kinds.size === 6 && fans.size === 6)
    assert.ok(open.size === 1 && open.has(30))
    const ray = new Raycaster()
    for (const [view, { eye, target, fov, lift }] of Object.entries(views)) {
      const camera = new PerspectiveCamera(fov, 16 / 9, .05, 165)
      if (lift) camera.setViewOffset(1920, 1080, 0, -lift * 1080, 1920, 1080)
      camera.position.fromArray(eye)
      camera.lookAt(...target)
      camera.updateMatrixWorld(true)
      const distance = { near: 3, street: 10, fronts: 26, row: 60, tilted: 3 }[view]
      if (distance) close(camera.position.distanceTo(new Vector3(...target)), distance)
      if (view === 'row' || view === 'fronts') {
        const p = panes[0].geometry.attributes.position, ndc = new Vector3()
        for (let i = 0; i < p.count; i++) {
          ndc.fromBufferAttribute(p, i).applyMatrix4(panes[0].matrixWorld).project(camera)
          assert.ok(Math.abs(ndc.x) < 1 && Math.abs(ndc.y) < 1 && Math.abs(ndc.z) < 1, view)
        }
        continue
      }
      if (view === 'street') {
        const sill = new Vector3(0, .93, -.18).project(camera)
        const head = new Vector3(0, 10.53, -.18).project(camera)
        close(sill.x, head.x)
        assert.ok(sill.y > -.9 && sill.y < -.5 && head.y > .7 && head.y < 1)
        continue
      }
      // The meeting rail is at the centre of the casement.
      ray.setFromCamera(new Vector2(view === 'lead' ? -.08 : 0, 0), camera)
      const hit = ray.intersectObject(group, true)[0]
      assert.ok(hit?.object === panes[0], view)
      assert.ok(a.getZ(hit.face.a) === ({ lead: 27, tilted: 68 }[view] ?? 44), view)
      if (view === 'tilted') close(hit.face.normal.y, Math.sin(.93))
    }
  } finally { dispose() }
})

test('the complete street fits the frame budget even when refreshing the sun shadow', async () => {
  const { group, lamp, dispose } = roomsStreet({ props: (await streetAsset()).scene })
  try {
    group.updateMatrixWorld(true)
    let draws = 0, triangles = 0, casters = 0, shadow = 0
    const horn = new Box3(), p = new Vector3()
    group.traverse(o => {
      if (!o.isMesh) return
      const g = o.geometry, { position, lampGlass } = g.attributes
      for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite), o.name)
      assert.ok(!Array.isArray(o.material))
      const faces = (g.index ?? position).count / 3 * (o.isInstancedMesh ? o.count : 1)
      draws++; triangles += faces
      if (o.castShadow) { casters++; shadow += faces }
      if (lampGlass) {
        assert.ok(lampGlass.array.includes(0) && o.material.emissiveNode)
        for (let i = 0; i < position.count; i++) if (lampGlass.getX(i))
          horn.expandByPoint(p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld))
      }
      if (o.material.isMeshStandardNodeMaterial) for (const gl of [false, true]) {
        const b = code(o, gl)
        assert.ok(!/\b(NaN|Infinity|undefined)\b/.test(b.vertexShader + b.fragmentShader), o.name)
      }
    })
    assert.ok(horn.containsPoint(lamp.centre))
    assert.ok(group.getObjectByName('handcart')?.isMesh && group.getObjectByName('planter flowers')?.count === 3)
    assert.ok(group.getObjectByName('ridge')?.isInstancedMesh)
    // Reserve room for the sky and output pass in addition to the complete,
    // unculled street and the single cached directional shadow map.
    assert.ok(draws + casters + 2 <= 60, draws + ' street draws + ' + casters + ' shadow draws')
    assert.ok(triangles + shadow + 16 <= 150000, triangles + ' street triangles + ' + shadow + ' shadow triangles')

    // Project the whole staggered slate cover back into the plane of the
    // workshop. No corner of a trimmed tile may overhang either opening.
    const inv = roofFrame(4.2, 9.87, .395).invert(), matrix = new Matrix4()
    let slates = 0
    group.traverse(o => {
      if (!o.isInstancedMesh || !o.name.startsWith('square')) return
      const { position } = o.geometry.attributes
      slates += o.count
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, matrix)
        assert.ok(matrix.determinant() > 0)
        matrix.premultiply(inv)
        for (let j = 0; j < position.count; j++) {
          p.fromBufferAttribute(position, j).applyMatrix4(matrix)
          if (p.y > 1.5 && p.y < 2.74) assert.ok(Math.min(Math.abs(p.x - 2.6), Math.abs(p.x - 5.8)) >= .96)
        }
      }
    })
    assert.ok(slates > 2000)
  } finally { dispose() }
})

test('spill follows the matching panes on both backends and adds no meshes, lamps or triangles', () => {
  const street = roomsStreet(), plain = roomsStreet({ spill: false })
  try {
    const inspect = ({ group, rooms }) => {
      const receivers = [], kinds = new Map()
      let meshes = 0, triangles = 0, pane
      group.traverse(o => {
        assert.ok(!o.isLight)
        if (!o.isMesh) return
        const { position, roomPane, roomSpill } = o.geometry.attributes
        assert.ok(position.array.every(Number.isFinite))
        meshes++
        triangles += (o.geometry.index ?? position).count / 3 * (o.isInstancedMesh ? o.count : 1)
        if (o.material === rooms) {
          pane = o
          for (let i = 0; i < roomPane.count; i++) {
            const label = roomPane.getW(i)
            kinds.set(roomPane.getZ(i), label < 0 ? -label - 1 : label)
          }
        }
        if (roomSpill) receivers.push(o)
      })
      return { receivers, kinds, pane, triangles, meshes }
    }
    const { receivers, kinds, pane, triangles, meshes } = inspect(street), off = inspect(plain)
    assert.ok(off.triangles === triangles && off.meshes === meshes && off.receivers.length === 0 && receivers.length === 3)
    const counts = []
    for (const mesh of receivers) {
      assert.ok(mesh.material.emissiveNode === street.rooms.spillNode)
      const { roomSpill: a, position } = mesh.geometry.attributes, ids = new Set()
      assert.ok(a.itemSize === 3 && a.count === position.count && a.array.every(Number.isFinite))
      for (let i = 0; i < a.count; i++) {
        assert.ok(a.getZ(i) >= 0 && a.getZ(i) <= .12)
        if (a.getZ(i) === 0) continue
        const id = a.getX(i)
        assert.ok(kinds.get(id) === a.getY(i))
        if (position.getZ(i) > .3) assert.ok((id - 19) % 8 < 2)
        ids.add(id)
      }
      counts.push(ids.size)
    }
    assert.ok(counts.sort((a, b) => a - b).join(',') === '12,48,48')
    street.rooms.setLighting({ daylight: .13, litShare: .36 })
    for (const gl of [false, true]) {
      const uniforms = code(pane, gl).uniforms.vertex.map(u => u.node).filter(n => n.value === .13 || n.value === .36)
      assert.ok(uniforms.length === 2)
      for (const mesh of receivers) {
        const b = code(mesh, gl)
        assert.ok(b.vertexShader.includes('roomSpill'))
        assert.ok(uniforms.every(n => b.uniforms.vertex.some(u => n === u.node)))
        assert.ok(!b.uniforms.fragment.some(u => u.node.value?.isDataArrayTexture))
      }
    }
  } finally { street.dispose(); plain.dispose() }
})

// Code generation only. No DOM, renderer.init(), device, context, render or
// shader compiler. Stand in for the feature queries made by the two builders.
function code(mesh, forceWebGL, environment = null, multiDraw = false) {
  const renderer = new WebGPURenderer({ forceWebGL, canvas: { width: 1, height: 1 } })
  renderer.hasFeature = () => false
  if (forceWebGL) renderer.backend.extensions = { has: name => multiDraw && name === 'WEBGL_multi_draw' }
  const builder = renderer.backend.createNodeBuilder(mesh, renderer)
  builder.getUniformBufferLimit = () => 16384
  builder.camera = new PerspectiveCamera()
  builder.scene = new Scene()
  builder.context.material = mesh.material
  if (mesh.material.isMeshStandardNodeMaterial)
    builder.lightsNode = TSL.lights([new HemisphereLight(), new DirectionalLight(), new PointLight()])
  if (environment) {
    builder.scene.environment = environment
    builder.environmentNode = environment.isCubeTexture ? TSL.cubeTexture(environment) : TSL.texture(environment)
  }
  builder.build()
  return builder
}

test('one node graph generates both backends, with all four image samples behind the distance branch', () => {
  const rooms = createRoomMaterial({ fadeDistance: 47, seed: -66 })
  const g = new PlaneGeometry(1.2, 1.8), mesh = new Mesh(g, rooms), instances = new InstancedMesh(g, rooms, 4096)
  const batch = new BatchedMesh(3, 4, 6, rooms), key = batch.addGeometry(g)
  batch.addInstance(key); batch.addInstance(key)
  const m = new FacadeMesh({ rooms })
  windowLights(m, new Frame([-3, 0], [3, 0]), { s: 3, y: 1, w: 1, h: 2 })
  const facade = m.toGroup(finishes), glass = paneBatch(facade, rooms)
  for (const gl of [false, true]) for (const obj of [mesh, instances, batch, glass]) {
    const { vertexShader: vs, fragmentShader: fs } = code(obj, gl)
    const start = fs.indexOf('< 47.0'), end = fs.lastIndexOf('}', fs.lastIndexOf('// result'))
    assert.ok(start > 0 && end > start)
    const reads = Array.from(fs.matchAll(/texture(?:SampleLevel|Lod)\(/g))
    assert.ok(reads.length === 4 && reads.every(r => r.index > start && r.index < end))
    // Inside the close path, only cloth is unconditional. The room needs
    // enough light, and the table and sill each have a further bounds test.
    const scope = i => fs.slice(0, i).split('{').length - fs.slice(0, i).split('}').length
    assert.ok(reads.map(r => scope(r.index) - scope(start)).join(',') === '2,3,1,2')
    const far = fs.indexOf('> 31.96')
    assert.ok(far > 0 && far < start && fs.slice(0, far).includes('fract('))
    assert.ok(fs.slice(far, start).includes('dot(') && fs.slice(far, start).includes('smoothstep('))
    assert.ok(!fs.includes('NaN') && !fs.includes('undefined') && !vs.includes('undefined'))
    assert.ok(vs.includes('roomPane') === (obj === glass))
    if (obj === instances) assert.ok(/instanceIndex|gl_InstanceID/.test(vs))
    if (obj === batch) {
      // The matrix fetches and the room choices must both resolve the
      // indirection table, including WebGL 2 without multi-draw.
      assert.ok(Array.from(vs.matchAll(/textureLoad\(|texelFetch\(/g)).length >= 6)
      assert.ok(vs.includes(gl ? 'nodeUniformDrawId' : 'instanceIndex'))
    }
  }
  assert.ok(code(batch, true, null, true).vertexShader.includes('gl_DrawID'))
  assert.ok(rooms.isNodeMaterial && !rooms.transparent && rooms.depthWrite)
  for (const m of facade.children) m.geometry.dispose()
  g.dispose(); instances.dispose(); batch.dispose(); rooms.dispose()
})

test('day exposure changes with daylight and validates the whole update before touching uniforms', () => {
  const rooms = createRoomMaterial(), mesh = new Mesh(new PlaneGeometry(), rooms)
  const b = code(mesh, false), version = rooms.version
  const gain = b.uniforms.fragment.find(u => u.node.value === 1 - 2 ** -3.5).node
  rooms.setLighting({ dayExposure: 4 }).setLighting({ daylight: .5 }).setLighting({ litShare: .51 })
  close(gain.value, (1 - 2 ** -4) * .25)
  assert.throws(() => rooms.setLighting({ daylight: 1, litShare: 0, dayExposure: 11 }), RangeError)
  close(gain.value, (1 - 2 ** -4) * .25)
  for (const v of [.5, .51]) assert.ok(b.uniforms.vertex.some(u => u.node.value === v))
  rooms.setLighting({ daylight: 0, dayExposure: 10 })
  close(gain.value, 0)
  rooms.setLighting({ daylight: 1 })
  close(gain.value, 1 - 2 ** -10)
  rooms.setLighting({ dayExposure: 0 })
  close(gain.value, 0)
  assert.ok(rooms.version === version)
  mesh.geometry.dispose(); rooms.dispose()
})

test('steep sky reflections gain luminance and lose saturation on the upper and arched windows', () => {
  const ops = {
    max: Math.max, mix: (a, b, t) => a.lerp(b, t), vec3: (r, g, b) => new Color(r, g, b),
    smoothstep: (a, b, x) => MathUtils.smoothstep(x, a, b)
  }
  const saturation = c => (c.b - c.r) / c.b
  const sky = reflectedSky(ops, .52, .15)
  for (const [height, angle] of [[.85, .45], [.52, .8]]) {
    const steep = reflectedSky(ops, height, angle)
    assert.ok(luminance(steep) > luminance(sky) && saturation(steep) < saturation(sky))
  }
  for (const [x, y] of [[0, 9.02], [-2.65, 9.02], [-5.75, 6.42], [-8.4, 6.42]]) {
    const ray = new Vector3(x, y, -.18).sub(new Vector3(...views.street.eye)).normalize()
    const c = reflectedSky(ops, ray.y, 1 - Math.abs(ray.z))
    assert.ok(c.r < c.g && c.g < c.b && saturation(c) < .45 && luminance(c) > .64)
  }
})

test('reflection consumes the scene cube, latitude-longitude or prefiltered texture on both backends', () => {
  const rooms = createRoomMaterial({ bars: 'timber', glass: 'cylinder' }), mesh = new Mesh(new PlaneGeometry(), rooms)
  const pmrem = new DataTexture(new Uint8Array(336 * 128 * 4), 336, 128)
  pmrem.mapping = 306 // CubeUVReflectionMapping, no longer exported by Three 0.187
  for (const env of [new CubeTexture(), new DataTexture(new Uint8Array(32), 4, 2), pmrem]) {
    for (const gl of [false, true]) {
      const { uniforms, fragmentShader } = code(mesh, gl, env)
      assert.ok(uniforms.fragment.some(u => u.node.value === env))
      assert.ok(fragmentShader.includes('reflect('))
    }
    env.dispose()
  }
  mesh.geometry.dispose(); rooms.dispose()
})

test('seeds, uniform-only light changes, atomic validation and shared panel lifetime', () => {
  const a = createRoomMaterial({ kind: 'modern', seed: 8 }), b = createRoomMaterial({ kind: 'modern', seed: 9 })
  const g = new PlaneGeometry(), mesh = new Mesh(g, a), compiled = code(mesh, false)
  const other = code(new Mesh(g, b), false)
  const panels = builder => builder.uniforms.fragment.find(u => u.node.value?.isDataArrayTexture).node.value
  const lighting = () => compiled.uniforms.vertex.map(u => u.node.value).filter(x => typeof x === 'number')
  const atlas = panels(compiled), original = a.fragmentNode, version = a.version
  assert.ok(panels(other) === atlas && compiled.vertexShader !== other.vertexShader)
  assert.ok(lighting().includes(1) && lighting().includes(.3))
  a.setLighting({ daylight: .14 }).setLighting({ litShare: .46 })
  assert.ok(lighting().includes(.14) && lighting().includes(.46))
  assert.throws(() => a.setLighting({ daylight: .2, litShare: -1 }), RangeError)
  assert.ok(lighting().includes(.14) && a.version === version && a.fragmentNode === original)
  assert.ok(other.uniforms.vertex.some(u => u.node.value === 1))
  let releases = 0
  atlas.addEventListener('dispose', () => releases++)
  a.dispose(); a.dispose()
  assert.ok(releases === 0)
  b.dispose()
  assert.ok(releases === 1)
  g.dispose()
})

test('the relief casts a soft contact shadow and lights curved porcelain on the window side', () => {
  const p = new Relief(), image = new Uint8Array(size * size * 4)
  p.begin(1)
  const grey = 0xbfbfbf
  p.block(0, 0, size, size, 0, grey, 0)
  p.block(96, 60, 60, 141, 12, grey, 2)
  p.turn(210, 30, 1, [[0, 8], [23, 16], [42, 8]], grey, .63)
  p.finish(image, [128, 128, 100], 0)
  const at = (x, y) => image[(size * y + x) * 4]
  assert.ok(at(156, 145) + 18 < at(160, 145) && at(160, 145) + 10 < at(178, 145))
  assert.ok(at(204, 53) > 213 && at(204, 53) > at(210, 53) + 25 && at(210, 53) > at(223, 53) + 55)
  p.begin(2)
  p.finish(image, [128, 128, 100], .5)
  assert.ok(image.every(x => x === 0), 'reusing a slice must leave transparent black behind')
})

test('the generated room library has solid walls, transparent furniture and distinct curtain coverage', () => {
  const owner = new MeshBasicMaterial(), { map } = roomPanels(owner)
  const data = map.image.data, area = size * size
  assert.ok(map.image.depth === layers.count && map.generateMipmaps && data.byteLength <= 7.25 * 1024 ** 2)
  const coverage = i => {
    let alpha = 0
    for (let k = i * area; k < (i + 1) * area; k++) alpha += data[4 * k + 3]
    return alpha / (255 * area)
  }
  for (let i = 0; i < layers.furniture; i++) assert.ok(coverage(i) === 1)
  for (let i = layers.furniture; i < layers.floor; i++) assert.ok(coverage(i) > .04 && coverage(i) < .3)
  for (let i = layers.floor; i < layers.curtain; i++) assert.ok(coverage(i) === 1)
  const c = layers.curtain
  assert.ok(coverage(c) < .35 && coverage(c + 1) > .45 && coverage(c + 1) < .7 && coverage(c + 2) > .97)
  // The net has broad vertical folds. A high-contrast repeating mesh would
  // show as large adjacent differences in both directions before filtering.
  let across = 0, along = 0, samples = 0
  for (let y = 12; y < size - 20; y++) for (let x = 14; x < size - 14; x++) {
    const k = 4 * ((c + 3) * area + y * size + x)
    across += Math.abs(data[k] - data[k + 4])
    along += Math.abs(data[k] - data[k + 4 * size])
    samples++
  }
  assert.ok(coverage(c + 3) === 1 && along / samples < 3 && across / samples < 10 && across > along * 2)
  for (let i = layers.sill; i < layers.count; i++) assert.ok(coverage(i) > .1 && coverage(i) < .4)
  for (const kind of roomKinds) createRoomMaterial({ kind }).dispose()
  owner.dispose()
})

const atlasOf = b => b.uniforms.fragment.find(u => u.node.value?.isDataArrayTexture).node.value

test('a year or a lamp changes only the two tables and their light, and never the rest of the house', () => {
  const area = 4 * size * size, slice = (b, i) => Buffer.from(b.buffer, b.byteOffset + i * area, area)
  const plain = paintRoomPanels()
  assert.ok(Buffer.compare(plain, paintRoomPanels({ year: 1950 })) === 0)
  for (const [year, lamp] of [[1300, 'candle'], [1605, 'candlestick'], [1840, 'oil']]) {
    const painted = paintRoomPanels({ lamp })
    assert.ok(Buffer.compare(painted, paintRoomPanels({ year })) === 0)
    assert.ok(Buffer.compare(painted, paintRoomPanels({ year: 1950, lamp })) === 0)
    for (let i = 0; i < layers.count; i++) {
      const table = i >= layers.furniture && i < layers.floor
      assert.ok(slice(painted, i).equals(slice(plain, i)) !== table, lamp + ' layer ' + i)
      if (!table) continue
      // The brightest texels are the flames. They sit where the light of the shader comes from.
      let y = 0, n = 0, lit = 0
      for (let k = 0; k < size * size; k++) {
        const o = i * area + 4 * k
        if (painted[o + 3] > 250 && painted[o + 1] > 250 && painted[o] > 250) { y += Math.floor(k / size) * 158 / size; n++; lit = Math.max(lit, painted[o + 2]) }
      }
      assert.ok(n > 8 && Math.abs(y / n - flames[lamp].y) < 9, lamp + ' flame at ' + y / n)
    }
  }
})

test('finished panels come from a worker, arrive late and are shared by their source', async () => {
  const worker = new Thread(`const { parentPort } = require('node:worker_threads'); globalThis.self = { postMessage: (m, t) => parentPort.postMessage(m, t) }
    import(${JSON.stringify(new URL('../src/rooms/worker.js', import.meta.url).href)}).then(() => parentPort.on('message', data => self.onmessage({ data })))`, { eval: true })
  let ended = false
  const like = { postMessage: m => worker.postMessage(m), terminate() { ended = true; return worker.terminate() } }
  worker.on('message', data => like.onmessage({ data })); worker.on('error', e => like.onerror(e))
  const panels = loadRoomPanels({ year: 1605, createWorker: () => like })
  const a = createRoomMaterial({ year: 1605, panels }), b = createRoomMaterial({ year: 1605, panels, seed: 4 })
  const g = new PlaneGeometry(), map = atlasOf(code(new Mesh(g, a), false)), version = map.version
  assert.ok(map === atlasOf(code(new Mesh(g, b), false)) && map.image.data.every(x => x === 0))
  await a.ready; await b.ready
  const local = paintRoomPanels({ lamp: 'candlestick' })
  assert.ok(ended && map.version > version && Buffer.compare(map.image.data, local) === 0)
  // No worker, or one that fails, gives the same bytes from the page.
  const warn = console.warn; let warnings = 0; console.warn = () => warnings++
  const broken = { postMessage() { queueMicrotask(() => this.onerror({ message: 'blocked' })) }, terminate() {} }
  for (const createWorker of [undefined, () => broken, () => { throw new Error('no workers') }])
    assert.ok(Buffer.compare(await loadRoomPanels({ year: 1605, createWorker }), local) === 0)
  console.warn = warn
  assert.ok(warnings === 2)
  const c = createRoomMaterial({ panels: local })
  assert.ok(atlasOf(code(new Mesh(g, c), false)).image.data === local)
  const late = createRoomMaterial({ panels: Promise.resolve(new Uint8Array(4)) })
  await assert.rejects(late.ready, TypeError)
  assert.throws(() => createRoomMaterial({ panels: new Uint8Array(4) }), TypeError)
  let released = 0; map.addEventListener('dispose', () => released++)
  a.dispose(); assert.ok(released === 0); b.dispose(); assert.ok(released === 1)
  c.dispose(); late.dispose(); g.dispose()
})

test('glass can have surroundings of its own, and exposure leaves them alone', () => {
  const panels = paintRoomPanels()
  const g = new PlaneGeometry(), scene = new CubeTexture(), own = new CubeTexture(), flat = new DataTexture(new Uint8Array(32), 4, 2)
  const used = (b, t) => b.uniforms.fragment.some(u => u.node.value === t)
  for (const gl of [false, true]) {
    for (const environment of [own, flat, TSL.cubeTexture(own), (direction, roughness) => TSL.cubeTexture(own, direction).level(roughness).rgb]) {
      const rooms = createRoomMaterial({ environment, panels }), b = code(new Mesh(g, rooms), gl, scene)
      assert.ok(used(b, environment === flat ? flat : own) && !used(b, scene))
      rooms.dispose()
    }
    const rooms = createRoomMaterial({ environment: null, panels }), b = code(new Mesh(g, rooms), gl, scene)
    assert.ok(!used(b, scene) && b.fragmentShader.includes('reflect('))
    rooms.dispose()
  }
  const rooms = createRoomMaterial({ exposure: .3, panels }), b = code(new Mesh(g, rooms), false), version = rooms.version
  const gain = b.uniforms.fragment.find(u => u.node.value === .3).node
  rooms.setLighting({ exposure: .115 })
  assert.ok(gain.value === .115 && rooms.version === version)
  assert.throws(() => rooms.setLighting({ exposure: -1, daylight: 0 }), RangeError)
  assert.ok(gain.value === .115)
  for (const environment of ['sky', 4, {}]) assert.throws(() => createRoomMaterial({ environment }), TypeError)
  rooms.dispose(); g.dispose()
})

test('reject impossible window options before allocating images or building a batch', () => {
  for (const bad of [{ kind: 'unknown' }, { bars: 'plastic' }, { glass: 'ice' }, { depth: 0 }, { fadeDistance: Infinity },
    { daylight: NaN }, { litShare: 1.1 }, { dayExposure: -1 }, { dayExposure: NaN }, { seed: .5 },
    { exposure: 0 }, { lamp: 'neon' }, { year: 1605.5 }])
    assert.throws(() => createRoomMaterial(bad), RangeError)
  assert.throws(() => new Stonework({ rooms: plain }), TypeError)
  assert.throws(() => new FacadeMesh({ rooms: plain }), TypeError)
})
