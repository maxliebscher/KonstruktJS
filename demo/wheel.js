import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { FacadeMesh, tileMaps, noiseField } from 'konstruktjs/facade'
import { logHouse } from 'konstruktjs/loghouse'
import { createPumpingWheel, launder, waterFall } from 'konstruktjs/waterwheel'

const noise = noiseField(4), wood = (hex, extra) => { const c = new THREE.Color(hex), b = [c.r, c.g, c.b].map(v => 255 * v ** (1 / 2.2)); return new THREE.MeshStandardMaterial({ ...tileMaps(256, 1, 1, (u, v) => { const g = noise(u, v, 4) * .3 + noise(u * 21 % 1, v, 5) * .7 - .5; return [...b.map(x => x * (1 + g * .55)), g * .002, .85] }), ...extra }) }, flat = (color, roughness, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra })
const materials = { log: wood(0x8f7350), logEnd: flat(0xb09468, .9), chink: flat(0x4c4a34, 1), board: wood(0x8d8372), window: flat(0x18211f, .2), dark: flat(0x101010, 1), wood: wood(0x86694a), wet: wood(0x5a4733), iron: flat(0x2b2c2e, .5, { metalness: .5 }), stone: flat(0x958b77, .95), water: flat(0xa9c0c4, .1, { transparent: true, opacity: .7 }) }
// a bank on the left, a channel in the middle
const height = (x, z) => { const bank = THREE.MathUtils.smoothstep(-z, 1.6, 5.5) * 4.1, dip = -.75 * Math.exp(-((x - 1.2) ** 2) / 1.5); return bank + dip * (1 - bank / 4.1) }
const R = 2.1, hub = R + .1, scene = new THREE.Scene(), m = new FacadeMesh()
logHouse(m, { position: [-6.4, height(-6.4, -7.5), -7.5], turn: .35, width: 4.6, depth: 3.8, height: 2.8, bell: true, openings: { front: [{ s: 1.4, y: 1.35, w: .72, h: .55 }, { s: 3.2, y: 1.35, w: .72, h: .55 }], right: [{ s: 1.9, y: 0, w: .95, h: 1.95, door: true }] } })
logHouse(m, { position: [-6.6, .02, 3.6], turn: .15, width: 5.6, depth: 4, height: 2.3, roof: 'gabled', pitch: 38, seed: 5, openings: { front: [{ s: 1.4, y: 0, w: .95, h: 1.9, door: true }, { s: 3.8, y: .9, w: 1, h: .8 }] } })
const lip = hub + R + .12; launder(m, [[1.2, lip + .22, -10], [1.2, lip + .08, -3.4], [1.2, lip, -.35]], { width: .7, ground: height }); waterFall(m, [1.2, lip + .1, -.33], [0, 1], { width: .66, to: hub + R - .22, speed: 1.6 })
const works = createPumpingWheel({ radius: R, width: .95, materials, ground: (x, z) => height(x + 1.2, z) - hub }); works.group.position.set(1.2, hub, 0)
const land = new THREE.PlaneGeometry(70, 70, 280, 280).rotateX(-Math.PI / 2), p = land.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); land.computeVertexNormals()
const ground = new THREE.Mesh(land, flat(0x66713f, 1)); ground.receiveShadow = true; scene.add(ground, m.toGroup(materials), works.group)
const renderer = new THREE.WebGLRenderer({ antialias: true }); scene.background = new THREE.Color(0xb9c4cc); scene.fog = new THREE.Fog(0xb9c4cc, 30, 90); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(renderer.domElement)
const sun = new THREE.DirectionalLight(0xffe6c0, 4); sun.position.set(9, 14, 12); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .03; Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 60 }); scene.add(sun, new THREE.HemisphereLight(0xc9dcef, 0x6a6244, 1.5))
const views = { all: [[11, 6.5, 14], [-1.6, 2.2, -1.5], 40], wheel: [[7.5, 3.2, 6.6], [1.8, 2.2, .8], 42], house: [[-1.6, 6, 2.2], [-6.3, 5.4, -7.5], 40] }, query = new URLSearchParams(location.search), [from, to, fov] = views[query.get('view')] ?? views.all
const camera = new THREE.PerspectiveCamera(fov, 1, .1, 300), controls = new OrbitControls(camera, renderer.domElement); camera.position.set(...from); controls.target.set(...to); controls.maxPolarAngle = 1.55; controls.update()
const fit = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix() }; addEventListener('resize', fit); fit()
const still = query.get('angle'), draw = t => { works.set(still ? +still : t / 1000 * .7); renderer.render(scene, camera) }; draw(0); if (!still) renderer.setAnimationLoop(draw); document.documentElement.dataset.ready = 'yes'
