import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { FacadeMesh, createFacadeFinishes } from 'konstruktjs/facade'
import * as G from 'konstruktjs/gothic'
import { breakGroup, debris, heap } from 'konstruktjs/ruin'

/** A small made-up church, whole. */
export function church(materials) {
  const m = new FacadeMesh(), nave = G.rect(-5, -16, 5, 0), [south, east, north, west] = G.sides(nave), top = 9, gable = [[0, 0], [10, 0], [10, top], [5, top + 6], [0, top]]
  const door = { s: 5, y: 0, w: 3.2, h: 4.8, head: 'pointed', rise: 2.4 }, big = { s: 5, y: 3, w: 4.4, h: 8.2, head: 'pointed' }
  G.wall(m, south, 0, top, [door], { outline: gable, zone: 'render' }); G.portal(m, south, door, { orders: 3 }); G.wall(m, north, 0, top, [big], { outline: gable, zone: 'render' }); G.window(m, north, big, { lights: 4 })
  for (const f of [south, north]) { G.rake(m, f, [0, top], [5, top + 6]); G.rake(m, f, [5, top + 6], [10, top]) }
  for (const f of [east, west]) {
    const lights = [2.6, 8, 13.4].map(s => ({ s, y: 2.4, w: 2, h: 5, head: 'pointed' })); G.wall(m, f, 0, top, lights, { zone: 'render' }); for (const o of lights) G.window(m, f, o, { lights: 2 })
    G.battlement(m, f, 0, 16, top); for (const s of [.4, 5.3, 10.7, 15.6]) G.buttress(m, f, s, .7, 0, [[3, 1.1], [6.4, .7], [8.2, .4]])
  }
  G.plinth(m, nave, 0); for (const [x, z] of nave) G.pinnacle(m, [x, 8.2, z], { size: .8, shaft: 2.6, spire: 3.4 })
  return m.toGroup(materials)
}
const finishes = createFacadeFinishes().materials, materials = { ...finishes, render: finishes.stone, glass: new THREE.MeshStandardMaterial({ color: 0x18222a, roughness: .15 }) }, core = finishes.stone.clone()
core.color.set(0xc4c8cc); core.side = THREE.DoubleSide
const whole = church(materials), ramp = (v, a, b, h0, h1) => h0 + (h1 - h0) * Math.min(1, Math.max(0, (v - a) / (b - a)))
// What is left: the choir stands, the west wall falls away towards a gap, the front keeps its door.
const keep = (x, y, z) => Math.max(ramp(z, -15, -9, 20, 1.2), x > 0 ? ramp(z, -10, -2, 12, 6.5) : 1.2, z > -1.2 ? ramp(Math.abs(x), 0, 5, 8.2, 11) : 0) - y
const ruin = breakGroup(whole, keep, { core, thick: .8, walls: /^render/ }), rubble = heap([[-5, -6, 1.7, 5.5, 1.2], [0, -8, 1.1, 5], [4, -3, .7, 3.5], [-8, -9, .8, 4]])
const stones = debris(rubble, [-14, -17, 9, 4], [
  { size: [.5, .28, .34], count: 1500, colours: [0xb9aa88, 0xa59674, 0xc8bb9a] }, { size: [.24, .15, .2], count: 2600, colours: [0x9a8c70, 0x85745a, 0x75654f] }, { size: [.18, .2, 3.2], count: 60, colours: [0x6b5640, 0x57432f], tilt: .35, rough: .1 }
])

const scene = new THREE.Scene(), renderer = new THREE.WebGLRenderer({ antialias: true })
scene.background = new THREE.Color(0xb9c4cc); scene.fog = new THREE.Fog(0xb9c4cc, 70, 220)
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(renderer.domElement)
const sun = new THREE.DirectionalLight(0xffe2b8, 4.2); sun.position.set(-26, 30, 22); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .04; sun.shadow.bias = -.0004
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, far: 100 })
const mound = new THREE.PlaneGeometry(26, 24, 90, 84).rotateX(-Math.PI / 2).translate(-2, 0, -7), p = mound.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, rubble(p.getX(i), p.getZ(i)) - .1); mound.computeVertexNormals()
const grass = new THREE.Mesh(new THREE.CircleGeometry(200, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6f7a48, roughness: 1 })), earth = new THREE.Mesh(mound, new THREE.MeshStandardMaterial({ color: 0x8b7d62, roughness: 1 })); grass.receiveShadow = earth.receiveShadow = true
whole.position.x = 21; for (const g of [whole, ruin]) g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true })
scene.add(sun, new THREE.HemisphereLight(0xc9dcef, 0x7a6a4a, 1.4), grass, earth, ruin, stones, whole)
const near = new URLSearchParams(location.search).get('view') === 'near', camera = new THREE.PerspectiveCamera(near ? 46 : 36, 1, .1, 500), controls = new OrbitControls(camera, renderer.domElement)
if (near) { camera.position.set(-13, 3.4, 4); controls.target.set(0, 4, -8) } else { camera.position.set(-15, 13, 38); controls.target.set(8, 3.5, -5) } controls.maxPolarAngle = 1.55; controls.update()
const draw = () => renderer.render(scene, camera), fit = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); draw() }
controls.addEventListener('change', draw); addEventListener('resize', fit); fit(); document.documentElement.dataset.ready = 'yes'
