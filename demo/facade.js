import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import * as F from 'konstruktjs/facade'
import { gothicBay } from './gothic.js'
import { demoSheet, glassBay } from './glass.js'
import { paintSheet } from 'konstruktjs/gothic'
import { chapelBay, chapelFinishes, churchBay } from './chapel.js'
import { carvedBay } from './carved.js'
import { curvedBay, curvedFinishes } from './curved.js'
import { libraryBay, libraryFinishes, roomBay, roomFinishes } from './room.js'
import { tooledBay, tooledFinishes } from './tooled.js'
import { farmBay, farmFinishes } from './farm.js'
import { weatheredBay, weatheredFinishes } from './weathered.js'
import { masonryBay, masonryFinishes } from './masonry.js'

/** One made-up gabled bay that shows every ornament of the facade module. */
export function sampleBay() {
  const m = new F.FacadeMesh(), f = new F.Frame([-4.5, 0], [4.5, 0]), c = 4.5
  const upper = [2.4, 6.6].map(s => ({ s, y: 6, w: 1.4, h: 2.4 })), cellar = [1.7, 7.3].map(s => ({ s, y: .1, w: 1.1, h: .9, head: 'segment', rise: .25 }))
  const side = [1.7, 7.3].map(s => ({ s, y: 1.9, w: 1.1, h: 2.6, head: 'round' })), door = { s: c, y: .5, w: 1.7, h: 3.2, head: 'round' }
  const all = [...upper, ...cellar, ...side, door]
  m.face(f, [[0, 0], [9, 0], [9, 9.6], [0, 9.6]], 'brick', { holes: all.map(F.openingOutline), reveal: .22, revealZone: 'stone' })
  m.run([[-4.5, -3], [-4.5, 0], [4.5, 0], [4.5, -3]], F.profiles.base(.1, .5), 'plinth')
  m.run([[-4.5, -3], [-4.5, 0], [4.5, 0], [4.5, -3]], F.profiles.string(), 'stone', { y: 5.5 })
  m.run([[-4.5, -3], [-4.5, 0], [4.5, 0], [4.5, -3]], F.profiles.cornice(.45, .55), 'stone', { y: 9.1 })
  F.dentils(m, f, 0, 9, 9.13, { console: true, pitch: .4, height: .28, depth: .3 })
  for (const o of upper) {
    F.surround(m, f, o, { ears: .14, sill: true }); F.windowLights(m, f, o, { cols: 2, rows: [.62] })
    F.ledge(m, f, o.s - 1, o.s + 1, o.y + o.h + .16, F.profiles.cornice(.16, .14)); F.shell(m, f, o.s, o.y + o.h + .3, .7, { ry: .7 })
  }
  for (const o of side) { F.surround(m, f, o, { ears: .12 }); F.windowLights(m, f, o, { cols: 2, rows: [.75], bars: 0 }); F.ledge(m, f, o.s - .8, o.s + .8, o.y - .17, F.profiles.sill()) }
  for (const o of cellar) { F.surround(m, f, o, { width: .12, depth: .03 }); F.windowLights(m, f, o, { curtain: null, bars: 0 }) }
  m.face(f, F.openingOutline(door), 'wood', { d: -.25 })
  F.surround(m, f, door, { width: .22, depth: .1 })
  for (const s of [c - 1.45, c + 1.45]) {
    F.pier(m, f, s, 0, { width: .5, height: 1.1, d: .3 }); F.column(m, f.at(s, 1.1, .3), { height: 2.9, radius: .17, order: 'ionic' })
    F.obelisk(m, f, s, 4.75, { width: .34, height: 1.4, d: .25 })
  }
  m.box(f, c - 1.75, c + 1.75, 4, 4.4, 0, .5, 'stone'); F.ledge(m, f, c - 1.75, c + 1.75, 4.4, F.profiles.cornice(.2, .3), 'stone', .5)
  F.pediment(m, f, c, 4.72, 2.2, 1, { type: 'round', depth: .4, open: .5 })
  F.cartouche(m, f, c, 6.6, 1.2, 1.5); F.headMedallion(m, f, c, 8.2, .5)
  F.quoins(m, f, 0, .7, 9, { side: 1 }); F.quoins(m, f, 9, .7, 9, { side: -1 })
  const half = [[4.5, 9.65], [4.5, 10], ...F.arc(3.4, 10.9, .95, -.7, Math.PI * .62, 12), [2.5, 12], [2.35, 12.3], ...F.arc(3.2, 13.9, 1.55, Math.PI * 1.32, Math.PI * 1.02, 6), [1.6, 14.2], [1.6, 14.45], ...F.arc(.75, 14.6, .85, 0, Math.PI * .45, 6), [.75, 15.6], [.75, 16.2], [0, 16.2]]
  const attic = { s: c, y: 10.3, w: 1.3, h: 2 }
  F.scrolledGable(m, f, { s: c, half, holes: [F.openingOutline(attic)] }); F.windowLights(m, f, attic, { cols: 2, rows: [.6] }); F.surround(m, f, attic, { sill: true })
  for (const k of [-1, 1]) { F.volute(m, f, { cx: c + k * 3.4, cy: 10.75, r: .8, dir: k, start: Math.PI / 2 + k * 1.1 }); F.ballFinial(m, f, c + k * 2.75, 12, { height: 1.3, d: -.2 }); F.obelisk(m, f, c + k * 4.1, 9.7, { d: -.2, height: 2.2 }) }
  F.ring(m, f, c, 13.6, .55); F.ledge(m, f, c - 1.75, c + 1.75, 14.2, F.profiles.cornice(.25, .25))
  F.pediment(m, f, c, 16.1, 2, 1, { type: 'round', back: -.25, depth: .5 }); F.finial(m, f, c, 17, { height: 2.3, d: -.1 })
  const g = new F.Frame([5.5, 1], [10.5, 1])
  m.box(g, 0, 5, 0, .5, -.3, .3, 'plinth'); F.balustrade(m, g, .3, 4.7, .5); F.pier(m, g, .15, .5, { height: .95 }); F.pier(m, g, 4.85, .5, { height: .95 })
  F.chimney(m, new THREE.Vector3(7, 0, -2), { height: 5 }); F.hoodedDormer(m, new F.Frame([8, -1.5], [10, -1.5]), 1, .5); F.spike(m, new THREE.Vector3(11, 0, -2), {})
  m.polygon([[8, 0, -4], [12, 0, -4], [12, 4, -7], [8, 4, -7]].map(p => new THREE.Vector3(...p)), 'slate')
  return m
}

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82; document.body.append(renderer.domElement)
/** Painted glass with daylight behind it. */
const glassFinish = colour => { if (colour !== undefined) return new THREE.MeshStandardMaterial({ color: colour }); const steps = paintSheet(demoSheet); let r = steps.next(); while (!r.done) r = steps.next(); return new THREE.MeshStandardMaterial({ color: 0x222222, map: r.value, emissive: 0xffffff, emissiveMap: r.value, emissiveIntensity: .8 }) }
const q = new URLSearchParams(location.search), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(q.get('bay') === 'room' ? 68 : 35, 1, .1, 300), controls = new OrbitControls(camera, renderer.domElement)
scene.background = new THREE.Color(0xb9c4cc)
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55
const sun = new THREE.DirectionalLight(0xfff0d8, 3.4); sun.position.set(-14, 22, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 20, bottom: -10, far: 70 }); scene.add(sun)
const finishes = F.createFacadeFinishes(), inside = q.get('bay') === 'room', bay = inside ? roomBay() : q.get('bay') === 'library' ? libraryBay() : q.get('bay') === 'weathered' ? weatheredBay() : q.get('bay') === 'masonry' ? masonryBay() : q.get('bay') === 'tooled' ? tooledBay() : q.get('bay') === 'farm' ? farmBay() : q.get('bay') === 'gothic' ? gothicBay() : q.get('bay') === 'carved' ? carvedBay() : q.get('bay') === 'glass' ? glassBay() : q.get('bay') === 'chapel' ? chapelBay() : q.get('bay') === 'church' ? churchBay() : q.get('bay') === 'curved' ? curvedBay() : sampleBay()
scene.add(bay.toGroup({ ...finishes.materials, ...(inside ? roomFinishes() : q.get('bay') === 'library' ? libraryFinishes() : q.get('bay') === 'weathered' ? weatheredFinishes(q.get('runs') === 'uneven') : q.get('bay') === 'masonry' ? masonryFinishes() : q.get('bay') === 'tooled' ? tooledFinishes() : q.get('bay') === 'farm' ? farmFinishes() : q.get('bay') === 'glass' ? { picture: glassFinish(), dark: glassFinish(0x111111) } : ['chapel', 'church'].includes(q.get('bay')) ? chapelFinishes() : q.get('bay') === 'curved' ? curvedFinishes() : {}) }))
if (inside) { sun.intensity = 0; scene.environmentIntensity = .4; for (const x of [-3, 3]) { const lamp = new THREE.PointLight(0xffdcae, 22, 0, 1.7); lamp.position.set(x, 4.6, 0); scene.add(lamp) } }
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8c8678 })); ground.receiveShadow = true; scene.add(ground)
const eye = (q.get('eye') ?? (inside ? '-5.4,1.7,2.6' : q.get('bay') === 'library' ? '1.2,1.7,6.6' : q.get('bay') === 'carved' ? '-3,3,15' : q.get('bay') === 'glass' ? '1.2,3.4,11.5' : '-9,8,33')).split(',').map(Number), look = (q.get('look') ?? (inside ? '2.5,3.4,-1.2' : q.get('bay') === 'library' ? '0,1.6,0' : q.get('bay') === 'carved' ? '0,4.2,0' : q.get('bay') === 'glass' ? '0,3.2,0' : '1.5,9,0')).split(',').map(Number)
camera.position.set(...eye); controls.target.set(...look)
function size() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix() }
addEventListener('resize', size); size()
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); document.documentElement.dataset.ready = bay.triangles })
