import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Sitework, timberScaffold, billboard, boardStack, brickStack, concreteFrame, createSiteMaterials, derrick, gardenHut, heap, hoarding, lumberStack, openShed, poleScaffold, wireFence } from 'konstruktjs/site'

/** A frame of three storeys with its scaffold, a derrick on the slab, stores in the yard and a fence along the street. */
export function sampleSite() {
  const s = new Sitework({ seed: 11 }), levels = [4, 7.6, 11.2]
  concreteFrame(s, { to: 24, depth: 12, bays: 5, levels, done: i => i < 3 ? 3 : 2, filled: 2 }); poleScaffold(s, { from: 0.2, to: 14.2, height: 11.6 })
  derrick(s, { x: 19.6, y: 7.6, z: -5, height: 10, jib: 9, turn: 1.05, hook: 5, guy: 4, load: true })
  brickStack(s, { x: 17, z: 3.4 }); brickStack(s, { x: 19.6, z: 3.5, layers: 9 }); boardStack(s, { x: 23.4, z: 4 }); heap(s, { x: 17.5, z: 7, radius: 2, seed: 2 }); heap(s, { x: 22.6, z: 7.4, radius: 1.6, height: 0.6, seed: 5 })
  hoarding(s, { from: -1, to: 26, z: 11, gate: [8, 12] }); return s
}

/** Sheds, drying stacks and a painted panel behind a board fence. */
export function sampleYard({ detail = 'full' } = {}) {
  const s = new Sitework({ seed: 5 }), r = s.r
  openShed(s, { x: -3, z: -4, length: 22, depth: 9, stock: 0.6, ends: ['boards', 'gable'], detail })
  openShed(s, { x: 22, z: -5, length: 13, depth: 8, eave: 3.9, rise: 1.7, roof: 'boards', ends: 'render', stock: 0.4, detail })
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) if (i !== 2 || j) lumberStack(s, { x: i * 6.4, z: 1.6 + j * 3.6, layers: Math.round(r.range(12, 30)), width: r.range(1.4, 1.8), leaning: i === 1 && j ? 4 : 0, cover: i !== 3 || !j, detail })
  billboard(s, { x: 24, z: 3, detail }); hoarding(s, { from: -5, to: 36, z: 10, gate: [11, 16], height: 1.8 }); return s
}

/** Three huts of an allotment behind a wire fence. */
export function sampleGarden({ detail = 'full' } = {}) {
  const s = new Sitework({ seed: 9 })
  gardenHut(s, { detail, trim: [0.5, 0.85, 0.6], pipe: true }); gardenHut(s, { x: 5.4, z: -0.6, length: 3, depth: 2.4, form: 'lean', rise: 0.45, roof: 'metal', door: 0.68, window: 0.25, tint: [0.7, 0.8, 0.95], detail })
  gardenHut(s, { x: 10.2, z: 0.3, length: 4.4, depth: 3.2, roof: 'boards', tint: [0.9, 0.62, 0.45], trim: [1.7, 1.9, 2.1], detail }); wireFence(s, { from: -2, to: 16, z: 3.2, gate: [6, 7.2], detail }); return s
}

const scaffold = new URLSearchParams(location.search).get('view') === 'scaffold'
function sampleScaffold({ detail = 'full' } = {}) {
  const s = new Sitework({ seed: 11 })
  timberScaffold(s, { detail, form: 'corner', bays: 6, hoist: true, putlogHoles: true, toeBoards: true, ladderBays: [1, 4] })
  return s
}

const garden = new URLSearchParams(location.search).get('view') === 'garden', yard = new URLSearchParams(location.search).get('view') === 'yard', simple = new URLSearchParams(location.search).get('detail') === 'low'
const scene = new THREE.Scene(), renderer = new THREE.WebGLRenderer({ antialias: true })
scene.background = new THREE.Color(0xc3cdd4); renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); document.body.append(renderer.domElement); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping
const sun = new THREE.DirectionalLight(0xffe6c4, 3.6); sun.position.set(-14, 30, 34); sun.target.position.set(12, 3, 0); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0003; Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -20, far: 90 })
const land = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9b8c74, roughness: 1 })); land.receiveShadow = true
scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe0f0, 0x8a7a60, 1.5), land, simple ? new THREE.Mesh((scaffold ? sampleScaffold : garden ? sampleGarden : sampleYard)({ detail: 'low' }).painted(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })) : (scaffold ? sampleScaffold() : garden ? sampleGarden() : yard ? sampleYard() : sampleSite()).toGroup(createSiteMaterials()))
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.2, 400), controls = new OrbitControls(camera, renderer.domElement); camera.position.set(-9, 9, 27); controls.target.set(11, 5, 0); if (garden) { camera.position.set(1.5, 2.6, 10); controls.target.set(6.4, 1.1, 0) }
if (yard) { camera.position.set(-10, 10, 24); controls.target.set(13, 1, -1); sun.target.position.set(15, 0, 0) }
if (scaffold) { camera.position.set(14, 7, 12.5); controls.target.set(4.5, 3.9, -1.6); sun.target.position.set(4, 3, 0); sun.position.set(18, 19, 20); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 }); sun.shadow.mapSize.set(1536, 1536) }
controls.maxPolarAngle = 1.55; controls.update()
const render = () => renderer.render(scene, camera); controls.addEventListener('change', render)
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); render() })
render(); window.siteDemo = { camera, controls, render, renderer }
