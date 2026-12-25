import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { AshlarFacing, Stonework, boundaryWall, courseLevels, createCastleMaterials, curtainWall, drumCluster, earthwork, polygonTower, ridgedHouse, ring, roundMap, rubbleHeap, tooled, weathered } from 'konstruktjs/castle'

const ground = (x, z) => -.02 * Math.hypot(x, z) + .3 * Math.sin(x * .09) * Math.cos(z * .08)
const loop = (u, v = 2.4, more) => ({ u, v, w: .16, h: 1.3, depth: .5, back: 'void', ...more }), light = (u, v) => ({ u, v, w: 1.5, h: 2.1, head: 'pointed', lights: 2, depth: .45, back: 'glass', bars: 2 })
const jag = (level, amp) => (x, z) => level + amp * (Math.sin(x * .8 + z * .3) + .6 * Math.sin(z * 1.3 - x * .5) + .3 * Math.sin(x * 2.9 + z * 2.3))

/** A keep of grown-together drums, a gate with two octagons, square corner towers. One tower and one wall are broken off. */
export function sampleCastle() {
  const s = new Stonework(), square = (x, z, r) => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]
  const curtain = (a, b, openings = {}) => curtainWall(s, { line: [a, b], t: 2, top: 7.2, base: -3, inner: -1, ground, openings })
  drumCluster(s, { drums: [{ c: [-23, -5], r: 6, top: 19 }, { c: [-20, 4], r: 5, top: 18 }, { c: [-28, 3], r: 4.6, top: 17 }], base: -4, foot: -.4, ground })
  for (const x of [-4.6, 4.6]) polygonTower(s, { outline: ring([x, 20], 3.6, 8, Math.PI / 8), base: -3, foot: -.4, ground, top: 12.5, plinth: .3, strings: [7], quoin: false, sides: Array.from({ length: 8 }, () => [loop(1.35)]) })
  curtainWall(s, { line: [[2.4, 19], [-2.4, 19]], t: 3, top: 9, base: -3, inner: -1, ground, batter: 0, openings: { 0: [{ u: 2.4, v: -.5, w: 2.8, h: 4, head: 'pointed', depth: 1.4, back: 'door', trim: true }] } })
  polygonTower(s, { outline: square(23, 19, 3.8), base: -3, foot: -.7, ground, top: 14, strings: [6.5], sides: [0, 1, 2, 3].map(() => [light(3.8, 8.4), loop(3.8)]) })
  curtain([19, 19], [8, 19]); curtain([-8, 19], [-17.5, 9]); curtain([-19, -10], [-6, -21]); curtain([-6, -21], [8, -22])
  ridgedHouse(s, { quad: [[-7, -13], [7, -14], [7, -7], [-7, -6]], base: -2, foot: -.2, eaves: 4.2, pitch: .9, wall: 'stone', openings: { 0: [light(3.5, 1.2), light(7, 1.2), light(10.5, 1.2)], 2: [light(3.5, 1.2), light(7, 1.2), light(10.5, 1.2)] }, chimneys: [{ at: .3, w: .8, h: 1.4 }] })
  // The same calls below a broken edge give a ruin.
  s.cut = jag(6.2, 1.5); s.inside = -.6
  polygonTower(s, { outline: square(22, -20, 3.8), base: -3, foot: -.7, ground, top: 14, sides: [0, 1, 2, 3].map(() => [loop(3.8)]) })
  s.cut = (x, z) => 7 - 6.5 * Math.exp(-((z - 2) ** 2) / 60) + jag(0, .5)(x, z); curtain([23, -16], [23, 15]); s.cut = null
  rubbleHeap(s, { c: [27, 2], r: 5, h: 1.9, ground, seed: 3, blocks: 70 }); rubbleHeap(s, { c: [27, -23], r: 4.5, h: 1.7, ground, seed: 5, blocks: 60 })
  boundaryWall(s, { line: [[23, 23], [23, 40], [-2, 44]], ground, height: 2.8 })
  earthwork(s, { line: [[-14, 40], [-26, 32], [-36, 18]], ground, height: 2 })
  return s
}

/** A round tower of single cut stones for near views: a bed of mortar, blocks in courses, merlons of solid stones. */
export function sampleAshlar(c = [12, 32], r = 2.6, top = 5.4) {
  const s = new Stonework(), f = new AshlarFacing(), map = roundMap(c, r), base = -2, courses = courseLevels(base, top, { seed: 2 }), at = map.length * .25
  const openings = [{ u: at, v: -.6, w: 1.1, h: 2.3, head: 'pointed', back: 'door', depth: .5 }, { u: at, v: 3.1, w: .7, h: 1.1, back: 'glass', depth: .4 }, { u: at * 2.1, v: 2, w: .16, h: 1.3, back: 'void', depth: .5 }]
  s.panel('mortar', map, 0, map.length, base, top, { openings }); s.string('dressed', map, 0, map.length, top - .3, { project: .16 }); s.cap('paving', ring(c, r - .02), top - .2)
  f.lay(map, { v: [base, top], courses, openings, closed: true, marks: .1, seed: 3 })
  for (let k = 0; k < 8; k++) for (let j = 0; j < 4; j++) { const u = map.length * k / 8, w = j ? .62 : .5, y = top + j * .27; f.block(map, u + .005, u + map.length / 8 * w - .005, y + .005, y + .265, { d: -.02, back: .45, solid: true, tone: 1.02 }) }
  return { stonework: s, facing: f }
}

const scene = new THREE.Scene(), renderer = new THREE.WebGLRenderer({ antialias: true })
scene.background = new THREE.Color(0xb9c4cc); scene.fog = new THREE.Fog(0xb9c4cc, 90, 260)
renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
document.body.append(renderer.domElement); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping
const sun = new THREE.DirectionalLight(0xffe2b8, 4.2); sun.position.set(-34, 40, 56); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .05; sun.shadow.bias = -.0004
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 50, bottom: -50, far: 160 })
const materials = createCastleMaterials(), land = new THREE.PlaneGeometry(400, 400, 160, 160).rotateX(-Math.PI / 2), p = land.attributes.position
for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)))
land.computeVertexNormals(); const grass = new THREE.Mesh(land, new THREE.MeshStandardMaterial({ color: 0x6f7a48, roughness: 1 })); grass.receiveShadow = true
scene.add(sun, new THREE.HemisphereLight(0xc9dcef, 0x7a6a4a, 1.3), grass, sampleCastle().toGroup(materials))
const cut = sampleAshlar(), blocks = weathered(tooled(), { color: 0xffffff, stain: .2 }); blocks.vertexColors = true; blocks.color.setRGB(1.25, 1.18, 1.05)
const laid = new THREE.Mesh(cut.facing.geometry(), blocks); laid.castShadow = laid.receiveShadow = true
scene.add(cut.stonework.toGroup({ ...materials, mortar: new THREE.MeshStandardMaterial({ color: 0xb9ad92, roughness: 1 }) }), laid)
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, .3, 500), controls = new OrbitControls(camera, renderer.domElement)
camera.position.set(42, 27, 66); controls.target.set(0, 4, 0); controls.maxPolarAngle = 1.55; controls.update()
const render = () => renderer.render(scene, camera)
controls.addEventListener('change', render)
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); render() })
render(); window.castleDemo = { camera, controls, render }
