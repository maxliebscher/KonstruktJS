import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { courses, findValleys, TileRoof, valleyGutters } from 'konstruktjs/roof'

/** A hipped house with a wing, a slate shed, a bell roof, a cone, two sheds under pans and covers, a shelter in cut slates. */
export function sampleRoofs() {
  const roof = new TileRoof(), e = 3, t = 6.4
  // Main roof, 9 x 6 m with hips at both ends. A wing cuts into the front.
  const A = [-4.5, e, 3], B = [4.5, e, 3], C = [4.5, e, -3], D = [-4.5, e, -3], L = [-2.4, t, 0], R = [2.4, t, 0], apex = [0, 5, 3 - 2 / 3.4 * 3]
  roof.plane([A, [-1.6, e, 3], apex, [1.6, e, 3], B, R, L]); roof.plane([C, D, L, R], { seed: 2 }); roof.plane([B, C, R], { seed: 3 }); roof.plane([D, A, L], { seed: 4 })
  for (const s of [-1, 1]) roof.plane([[s * 1.6, e, 3], [s * 1.6, e, 4.6], [0, 5, 4.6], apex], { seed: 5 + s })
  roof.ridge(L, R).ridge(apex, [0, 5, 4.6])
  for (const [a, b, x, z] of [[A, L, -1, 1], [B, R, 1, 1], [C, R, 1, -1], [D, L, -1, -1]]) roof.ridge(a, b, { up: [x, 1.6, z] })
  roof.plane([[-10, 2.4, 2.4], [-5.8, 2.4, 2.4], [-5.8, 4, 0], [-10, 4, 0]], { kind: 'diamond' }); roof.plane([[-5.8, 2.4, -2.4], [-10, 2.4, -2.4], [-10, 4, 0], [-5.8, 4, 0]], { kind: 'square' })
  roof.turned([[1.9, 0], [1.45, .5], [1.2, 1.2], [.95, 2], [.45, 2.8], [.05, 4.2]], { centre: [7.4, e, 0], sides: 8, ribs: true })
  roof.turned([[1.8, 0], [.05, 2.9]], { centre: [11.6, e, 0], seed: 8 })
  roof.plane([[-9.6, 1.9, 7.4], [-6.2, 1.9, 7.4], [-6.2, 3.1, 4.4], [-9.6, 3.1, 4.4]], { kind: 'roman', seed: 11 }); roof.plane([[4, 1.9, 7.4], [7.6, 1.9, 7.4], [7.6, 3.1, 4.4], [4, 3.1, 4.4]], { kind: 'hollow', seed: 12 })
  // Hipped shelter in small slates, cut along the hips
  const [a, b, c, d] = [[-1.7, 6.6], [1.7, 6.6], [1.7, 9.4], [-1.7, 9.4]].map(([x, z]) => [x, 1.9, z]), l = [-.5, 3.3, 8], r = [.5, 3.3, 8]
  for (const [p, seed] of [[[d, c, r, l], 21], [[b, a, l, r], 22], [[c, b, r], 23], [[a, d, l], 24]]) roof.plane(p, { kind: 'square', size: .55, cut: true, seed })
  return roof
}

const plain = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.88, vertexColors: true, side: THREE.DoubleSide, ...more })
const scene = new THREE.Scene(), renderer = new THREE.WebGLRenderer({ antialias: true })
scene.background = new THREE.Color(0xb9c4cc)
renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
document.body.append(renderer.domElement); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.NeutralToneMapping
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5
const sun = new THREE.DirectionalLight(0xfff0da, 2.8); sun.position.set(-9, 15, 13); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 13, bottom: -13, far: 50 })
scene.add(sun, sampleRoofs().toGroup({ tile: plain(0xffffff), slate: plain(0xffffff, { roughness: 0.6 }), bed: plain(0x4a3a30), mortar: plain(0xa39888) }))
/** Lead in both valleys of the wing, found from the bare slopes. */
const slopes = [[[-4.5, 3, 3], [4.5, 3, 3], [2.4, 6.4, 0]], [[-4.5, 3, 3], [2.4, 6.4, 0], [-2.4, 6.4, 0]], ...[-1, 1].flatMap(s => [[[s * 1.6, 3, 1], [s * 1.6, 3, 4.6], [0, 5, 4.6]], [[s * 1.6, 3, 1], [0, 5, 4.6], [0, 5, 1]]])]
const lead = new THREE.Mesh(valleyGutters(findValleys(slopes.flat(2)), { width: .16, lift: .1 }), new THREE.MeshStandardMaterial({ color: 0x858b90, roughness: .55, metalness: .3 })); lead.castShadow = lead.receiveShadow = true; scene.add(lead)
const wall = new THREE.MeshStandardMaterial({ color: 0xcfc5b2, roughness: 0.95 }), body = (g, x, y, z) => { const m = new THREE.Mesh(g, wall); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m) }
body(new THREE.BoxGeometry(8.4, 3, 5.4), 0, 1.5, 0); body(new THREE.BoxGeometry(2.7, 3, 2), 0, 1.5, 3.5); body(new THREE.BoxGeometry(3.9, 2.4, 4.4), -7.9, 1.2, 0)
body(new THREE.CylinderGeometry(1.6, 1.6, 3, 8).rotateY(Math.PI / 8), 7.4, 1.5, 0); body(new THREE.CylinderGeometry(1.6, 1.6, 3, 40), 11.6, 1.5, 0)
for (const x of [-7.9, 5.8]) body(new THREE.BoxGeometry(3, 1.85, 2.5), x, 0.925, 5.9)
body(new THREE.BoxGeometry(3, 1.85, 2.4), 0, .925, 8)
/** Shed whose two smooth planes are stepped into courses of slate afterwards. */
const shed = new THREE.PlaneGeometry(3.4, 2.4); shed.setAttribute('uv', new THREE.BufferAttribute(shed.getAttribute('position').array.filter((_, i) => i % 3 < 2).map((v, i) => i % 2 ? v + 1.2 : v), 2))
const sheet = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), ink = sheet.getContext('2d') // 8 slates of 25 cm by 12 courses of 16 cm
for (let j = 0; j < 12; j++) for (let i = -1; i < 8; i++) { const g = 96 + (i + 8) % 8 * 37 % 29 + j * 53 % 31, h = 512 / 12; ink.fillStyle = `rgb(${g},${g + 4},${g + 7})`; ink.fillRect((i + j % 2 / 2) * 64, 512 - (j + 1) * h, 64, h); ink.fillStyle = '#33383b'; ink.fillRect((i + j % 2 / 2) * 64, 512 - (j + 1) * h, 2, h); ink.fillRect(0, 512 - j * h - 4, 512, 4) }
const slates = Object.assign(new THREE.CanvasTexture(sheet), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }); slates.repeat.set(1 / 2, 1 / 1.92)
for (const s of [0, Math.PI]) { const m = new THREE.Mesh(courses(shed.clone(), .16, .014), plain(0xffffff, { map: slates, vertexColors: false, roughness: .6 })); m.geometry.translate(0, 0, 1.2).rotateX(-Math.PI / 4).rotateY(s); m.position.set(9.7, 1.75, 5.9); m.castShadow = m.receiveShadow = true; scene.add(m) }
body(new THREE.BoxGeometry(3, 1.9, 2.8), 10, .95, 5.9)
const cap = new THREE.Shape([[-1.4, 0], [1.4, 0], [0, 1.4]].map(p => new THREE.Vector2(...p))); body(new THREE.ExtrudeGeometry(cap, { depth: 3, bevelEnabled: false }).rotateY(Math.PI / 2), 8.5, 1.9, 5.9)
const gable = new THREE.Shape([[-1.35, 3], [1.35, 3], [0, 4.7]].map(p => new THREE.Vector2(...p))); body(new THREE.ExtrudeGeometry(gable, { depth: 0.1, bevelEnabled: false }), 0, 0, 4.4)
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a9f8c, roughness: 1 })); ground.receiveShadow = true; scene.add(ground)
const near = new URLSearchParams(location.search).get('view') === 'near'
const camera = new THREE.PerspectiveCamera(near ? 30 : 34, innerWidth / innerHeight, 0.1, 200), controls = new OrbitControls(camera, renderer.domElement)
if (near) { camera.position.set(-1.5, 7, 11); controls.target.set(-0.6, 4.4, 2) } else { camera.position.set(-3, 13, 25); controls.target.set(1, 2.6, 0) }
controls.update()
const draw = () => renderer.render(scene, camera)
controls.addEventListener('change', draw)
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); draw() })
draw(); document.documentElement.dataset.ready = 'yes'
