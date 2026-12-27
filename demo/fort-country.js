import { building } from '../src/castle/garrison.js'
import { Stonework } from 'konstruktjs/castle'
import * as THREE from 'three'
import { rng } from '../src/castle/textures.js'

export function woodland(ctx, lanes, group, orchard) {
  const random = rng(119), trees = []
  const crown = (x, z, r, h) => {
    trees.push({ x, z, r, h })
    ctx.fillStyle = '#17280f85'
    ctx.beginPath()
    ctx.ellipse(x + h * .88, z + h * .16, h * 1.21, r * 1.14, .17, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const [cx, cz, width, length] of [
    [-573, 405, 146, 227], [412, 502, 168, 102], [775, 235, 149, 169],
    [-690, -128, 118, 130], [562, -336, 125, 102], [46, 685, 164, 119],
    [990, -274, 224, 90], [-882, 242, 179, 138], [-320, -652, 172, 92]
  ]) {
    for (let i = 0; i < width * length * .076; i++) {
      const u = random() * 2.6 - 1.3, v = random() * 2.6 - 1.3
      const x = cx + u * width, z = cz + v * length
      const density = 1 - u * u - v * v + .28 * Math.sin(.035 * x + 2 * Math.sin(z * .045)) + .2 * Math.cos(z * .068 + x * .02)
      if (density < random() * .58 - .14 || Math.hypot(x, z) < 510 || (x < -485 && x > -657 && z > -32 && z < 203)) continue
      if (lanes.some(line => line.some(([a, b]) => (x - a) ** 2 + (z - b) ** 2 < 230))) continue
      const h = 6 + random() * 9 + density * 4
      crown(x, z, 3.4 + random() * 3.7, h)
    }
  }
  for (const [x, z] of orchard) crown(x, z, 2.5 + random(), 5 + random() * 2)
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: 1 }), trees.length * 2)
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.28, .5, 1, 4, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x574431 }), trees.length)
  const obj = new THREE.Object3D(), color = new THREE.Color()
  trees.forEach(({ x, z, r, h }, i) => {
    obj.position.set(x, -4 + h * .33, z)
    obj.rotation.y = random() * 6
    obj.scale.set(1, h * .67, 1)
    obj.updateMatrix()
    trunks.setMatrixAt(i, obj.matrix)
    obj.position.y = -4 + h * .68
    obj.scale.set(r, h * .46, r * (.82 + random() * .52))
    obj.updateMatrix()
    crowns.setMatrixAt(i, obj.matrix)
    crowns.setColorAt(i, color.setHSL(.18 + random() * .096, .26 + random() * .21, .081 + random() * .132))
    const angle = random() * Math.PI * 2
    obj.position.set(x + Math.sin(angle) * r * .57, -4 + h * .38, z + Math.cos(angle) * r * .57)
    obj.scale.set(r * .83, h * .39, r * .73)
    obj.updateMatrix()
    crowns.setMatrixAt(i + trees.length, obj.matrix)
    crowns.setColorAt(i + trees.length, color.multiplyScalar(.62))
  })
  group.add(crowns, trunks)
}

// A street village. Its building materials belong to the main scene.
export function village(ctx, group, materials) {
  const s = new Stonework(), random = rng(892), orchard = []
  function lot(x, z, w, d, type) {
    ctx.fillStyle = '#937e56'
    ctx.fillRect(x - 4, z - 4, w + 8, d + 8)
    const q = [[x, z], [x + w, z], [x + w, z + d], [x, z + d]]
    if (w < d) q.push(q.shift())
    building(s, q, type, random, false, type !== 'chapel')
  }
  ctx.fillStyle = '#78834a'
  ctx.fillRect(-611, -15, 119, 181)
  lot(-572, 59, 27, 14, 'chapel')
  for (const sign of [-1, 1]) for (let k = 0; k < 10; k++) {
    if (sign < 0 && (k === 4 || k === 5)) continue
    const z = -9 + k * 17, x = -536 + sign * (17 + random() * 6)
    lot(x - 6, z, 10 + random() * 5, 6 + random() * 4, 'house')
    if (random() < .6) lot(x - 4 + sign * 18, z + 4, 7, 11, 'house')
  }
  for (const [x, z] of [[-622, 13], [-618, 94], [-556, 174]]) {
    ctx.fillStyle = '#717836'
    ctx.fillRect(x, z, 36, 58)
    for (let i = 4; i < 36; i += 9) for (let j = 5; j < 58; j += 9)
      orchard.push([x + i + random(), z + j + random()])
  }
  const hamlet = s.toGroup(materials)
  hamlet.position.y = -4.05
  group.add(hamlet)
  return orchard
}
