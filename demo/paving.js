import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createPaving, createPavingMaterial } from 'konstruktjs/paving'

// A bent street with a worn crown, a channel, a kerb that drops at a driveway and a slab pavement.
const line = [[-16, 3], [-2, 0], [16, 1.5]], smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const wave = (x, z) => 0.012 * Math.sin(x * 0.9 + z * 0.4) * Math.cos(z * 1.1 - x * 0.23), drop = x => smooth(2.6, 1.6, Math.abs(x - 4)), kerb = x => 0.12 - 0.095 * drop(x)
const street = (x, z) => wave(x, z) - 0.014 * Math.cos(z * 3.9), walk = x => kerb(x)
const material = createPavingMaterial(), layers = [
  createPaving({ line, band: [0, 6], bond: 'along', height: street, material, look: (x, z, r) => { const v = Math.sin(x * 0.7) * Math.sin(z * 1.3 + x * 0.2); return { tone: 0.95 + 0.14 * v, damp: smooth(0.75, 0.95, v) * 0.8, wear: 0.4 } } }),
  createPaving({ kind: 'kerb', line, band: [-0.3, 0], height: kerb, material, seed: 2 }),
  createPaving({ kind: 'slabs', line, band: [-3, -0.3], height: walk, material, seed: 3, mask: x => Math.abs(x - 4) > 1.7 }),
  createPaving({ kind: 'smallSetts', line, band: [-3, -0.3], height: walk, material, seed: 4, mask: x => Math.abs(x - 4) <= 1.7 })
]
const scene = new THREE.Scene(), renderer = new THREE.WebGLRenderer({ antialias: true })
scene.background = new THREE.Color(0xb9c4cc)
renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.NeutralToneMapping
document.body.append(renderer.domElement)
const sun = new THREE.DirectionalLight(0xfff0da, 4); sun.position.set(-9, 8, -7)
scene.add(sun, new THREE.HemisphereLight(0xcfdcea, 0x6a6050, 1.5), ...layers.map(p => p.group))
const bed = new THREE.PlaneGeometry(33, 18, 330, 180).rotateX(-Math.PI / 2), p = bed.attributes.position
for (let i = 0; i < p.count; i++) p.setY(i, street(p.getX(i), p.getZ(i)) - 0.03)
bed.computeVertexNormals(); scene.add(new THREE.Mesh(bed, new THREE.MeshStandardMaterial({ color: 0x6d6250, roughness: 1 })))
const near = new URLSearchParams(location.search).get('view') === 'near', camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 200), controls = new OrbitControls(camera, renderer.domElement)
if (near) { camera.position.set(7.6, 0.9, 3.4); controls.target.set(4, 0, -0.4) } else { camera.position.set(9, 4.2, 9); controls.target.set(1.5, 0, 0.2) }
controls.update()
const draw = () => { for (const layer of layers) layer.update(camera); renderer.render(scene, camera) }
controls.addEventListener('change', draw)
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); draw() })
draw(); document.documentElement.dataset.ready = 'yes'
