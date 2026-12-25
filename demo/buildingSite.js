import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Sitework, boardStack, brickStack, concreteFrame, createSiteMaterials, derrick, heap, hoarding, poleScaffold } from 'konstruktjs/site'

/** A frame of three storeys with its scaffold, a derrick on the slab, stores in the yard and a fence along the street. */
export function sampleSite() {
  const s = new Sitework({ seed: 11 }), levels = [4, 7.6, 11.2]
  concreteFrame(s, { to: 24, depth: 12, bays: 5, levels, done: i => i < 3 ? 3 : 2, filled: 2 }); poleScaffold(s, { from: 0.2, to: 14.2, height: 11.6 })
  derrick(s, { x: 19.6, y: 7.6, z: -5, height: 10, jib: 9, turn: 1.05, hook: 5, guy: 4, load: true })
  brickStack(s, { x: 17, z: 3.4 }); brickStack(s, { x: 19.6, z: 3.5, layers: 9 }); boardStack(s, { x: 23.4, z: 4 }); heap(s, { x: 17.5, z: 7, radius: 2, seed: 2 }); heap(s, { x: 22.6, z: 7.4, radius: 1.6, height: 0.6, seed: 5 })
  hoarding(s, { from: -1, to: 26, z: 11, gate: [8, 12] }); return s
}

const scene = new THREE.Scene(), renderer = new THREE.WebGLRenderer({ antialias: true })
scene.background = new THREE.Color(0xc3cdd4); renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); document.body.append(renderer.domElement); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping
const sun = new THREE.DirectionalLight(0xffe6c4, 3.6); sun.position.set(-14, 30, 34); sun.target.position.set(12, 3, 0); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0003; Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -20, far: 90 })
const land = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9b8c74, roughness: 1 })); land.receiveShadow = true
scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe0f0, 0x8a7a60, 1.5), land, sampleSite().toGroup(createSiteMaterials()))
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.2, 400), controls = new OrbitControls(camera, renderer.domElement); camera.position.set(-9, 9, 27); controls.target.set(11, 5, 0); controls.maxPolarAngle = 1.55; controls.update()
const render = () => renderer.render(scene, camera); controls.addEventListener('change', render)
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); render() })
render(); window.siteDemo = { camera, controls, render, renderer }
