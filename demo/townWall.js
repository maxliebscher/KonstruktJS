import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Stonework, createCastleMaterials, halfTower, townWall } from 'konstruktjs/castle'
import { TileRoof } from 'konstruktjs/roof'

const ground = (x, z) => 1.4 * Math.sin(x * .035) + .25 * Math.cos(z * .09)
/** A stretch of town wall that bends round a corner and climbs, with two half towers. */
export function sampleTownWall() {
  const s = new Stonework(), roof = new TileRoof(), tiles = (corners, { seed }) => roof.plane(corners, { seed })
  const line = [[-46, 12], [-14, 2], [22, 0], [40, 14], [44, 36]]
  townWall(s, { line, ground, tiles })
  for (const [c, facing, height] of [[[4, 1], -Math.PI / 2 - .04, 14], [[-30, 7], -Math.PI / 2 - .3, 12.5]]) halfTower(s, { c, facing, ground, height, tiles })
  return { s, roof }
}

const scene = new THREE.Scene(), renderer = new THREE.WebGLRenderer({ antialias: true })
scene.background = new THREE.Color(0xb9c8d4); scene.fog = new THREE.Fog(0xb9c8d4, 90, 260)
renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
document.body.append(renderer.domElement); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping
const inside = new URLSearchParams(location.search).has('town'), sun = new THREE.DirectionalLight(0xffe6c4, 4)
sun.position.set(-38, 44, inside ? 52 : -52); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .04; sun.shadow.bias = -.0004
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 50, bottom: -50, far: 170 })
const land = new THREE.PlaneGeometry(400, 400, 200, 200).rotateX(-Math.PI / 2), p = land.attributes.position
for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)))
land.computeVertexNormals(); const grass = new THREE.Mesh(land, new THREE.MeshStandardMaterial({ color: 0x6f7a48, roughness: 1 })); grass.receiveShadow = true
const { s, roof } = sampleTownWall(), plain = color => new THREE.MeshStandardMaterial({ color, roughness: .9, vertexColors: true })
scene.add(sun, new THREE.HemisphereLight(0xc9dcef, 0x7a6a4a, 1.3), grass, s.toGroup(createCastleMaterials()), roof.toGroup({ tile: plain(0xffffff), slate: plain(0xffffff), bed: plain(0x4a3a30), mortar: plain(0x9a8f80) }))
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .3, 500), controls = new OrbitControls(camera, renderer.domElement)
camera.position.set(-30, 13, inside ? 48 : -44); controls.target.set(0, 4, 4); controls.maxPolarAngle = 1.55; controls.update()
const render = () => renderer.render(scene, camera)
controls.addEventListener('change', render)
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); render() })
render(); window.townWallDemo = { camera, controls, render, renderer }
