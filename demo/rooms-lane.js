import { BufferAttribute, Group, InstancedMesh, Matrix4, MeshStandardNodeMaterial, TSL, Vector3 } from 'three/webgpu'
import { Stonework } from '../src/castle/stonework.js'
import { Assembly } from '../src/crossings/geometry.js'
import { buildRoad } from '../src/paths/road.js'
import { axes } from '../src/river/parts.js'
import { lantern } from '../src/river/bridge-timber.js'
import { createWalkSurface } from '../src/terrain/walk.js'
import { workshop } from '../src/workshop/frame.js'
import { bench } from '../src/workshop/furniture.js'
import { bed } from '../src/workshop/garden.js'

const run = (x, z, width) => [{ x: x - width / 2, z }, { x: x + width / 2, z }]

// Reuse the braced post, suspension eye and horn lantern from the toll
// bridge. Only the horn panes emit. The host can light the street at centre.
function streetLamp(x, z, y) {
  const anchors = run(x, z, 2), frame = axes(anchors, [1, 3])
  Object.assign(frame, { sound: true, deck: () => y, lanterns: [] })
  const m = new Assembly({ kind: 'street lantern', detail: 'full', seed: 33, anchors, parts: [] })
  lantern(m, frame, 0, 0, 1, y)
  const { group, plan } = m.compile()
  const metal = group.getObjectByName('metal'), g = metal.geometry
  const horn = plan.parts.find(p => p.role === 'lamp-horn')
  const mask = new BufferAttribute(new Float32Array(g.attributes.position.count), 1)
  for (let i = 0; i < horn.triangleCount * 3; i++) mask.setX(g.index.getX(horn.triangleStart * 3 + i), 1)
  g.setAttribute('lampGlass', mask)
  const level = TSL.uniform(0), finish = new MeshStandardNodeMaterial().copy(metal.material)
  finish.emissiveNode = TSL.vec3(4.6, 2.42, .83).mul(level).mul(TSL.attribute('lampGlass', 'float'))
  metal.material.dispose()
  metal.material = finish
  const { center } = frame.lanterns[0]
  return { group, level, centre: new Vector3(center.x, center.y, center.z) }
}

export function lane({ finishes, rooms, receive }) {
  const group = new Group()
  const road = buildRoad('road', [{ x: -34, z: 4.08 }, { x: 27, z: 4.08 }], {
    profile: 'street', width: 4.2, sidewalk: 'both', sidewalkPattern: 'slabs', sidewalkWidth: 1.76,
    crossfall: .02, kerbHeight: .15, blockLength: 1.21,
    inlets: [{ at: 33.25, side: 'left', length: .68 }, { at: 24.7, side: 'left', length: .61 }]
  }, () => -.18)
  const paving = road.group.getObjectByName('stone')
  const { position, uv } = paving.geometry.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i), position.getZ(i))
  paving.material.dispose()
  paving.material = finishes.lane
  if (receive) {
    receive(paving.geometry, true)
    paving.material.emissiveNode = rooms.spillNode
  }
  road.group.traverse(o => { o.castShadow = false })
  const court = new Stonework()
  court.cap('paving', [[-58, 8.31], [48, 8.31], [48, 76], [-58, 76]], -.026)
  const square = court.toGroup({ paving: finishes.paving }).children[0]
  square.castShadow = false
  group.add(road.group, square)

  // Place feet and wheels on the actual crossfall, including the raised walk.
  const walk = createWalkSurface(() => -.18)
  walk.add('lane', road.plan)
  const ground = (x, z) => walk.sample(x, z).floorY
  const lamp = streetLamp(-2.96, 1.42, ground(-2.96, 1.42))
  const seat = workshop('bench', run(-7.12, .59, 1.84), {}, ground)
  bench(seat, { frame: 'iron', arms: true, back: true })
  const box = workshop('planter', run(0, 0, .83), {})
  bed(box, { width: .5, height: .44, finish: 'green' }, 'planter')
  group.add(lamp.group, seat.finish().group)
  const sites = [[-8.74, .57], [-5.47, .54], [3.83, .78]]
  function repeat(part, matrix) {
    const mesh = new InstancedMesh(part.geometry, part.material, sites.length)
    mesh.name = part.name
    mesh.castShadow = part.name === 'wood'
    mesh.receiveShadow = true
    sites.forEach(([x, z], i) => mesh.setMatrixAt(i, matrix(x, z, i)))
    group.add(mesh)
  }
  const poses = sites.map(([x, z]) => new Matrix4().makeRotationX(-Math.atan(.02)).setPosition(x, ground(x, z), z))
  for (const part of box.finish().group.children) repeat(part, (x, z, i) => poses[i])

  const wheelY = ground(-11.56, 2.68), beds = sites.map(([x, z]) => ground(x, z) + box.plan.planting.points[0].y)
  walk.clear()
  function placeProps(props) {
    const cart = props.getObjectByName('handcart')
    cart.position.set(-11.56, wheelY, 2.68)
    cart.rotation.set(-Math.atan(.02), -1.32, 0)
    cart.scale.setScalar(1.22)
    cart.castShadow = cart.receiveShadow = true
    group.add(cart)
    const plant = props.getObjectByName('flowers')
    plant.name = 'planter flowers'
    repeat(plant, (x, z, i) => {
      const t = new Matrix4().makeRotationY(i * Math.PI)
      t.scale(new Vector3(1.32, .82 + i * .06, .83))
      return t.setPosition(x, beds[i] - .01, z)
    })
  }
  return {
    group, lamp, placeProps,
    dispose() {
      group.removeFromParent()
      group.traverse(o => {
        if (!o.isMesh) return
        o.geometry.dispose()
        if (o !== paving && o !== square) o.material.dispose()
        if (o.isInstancedMesh) o.dispose()
      })
    }
  }
}
