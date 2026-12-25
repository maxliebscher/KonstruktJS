import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { FacadeMesh, Frame, createFacadeFinishes, dentils } from 'konstruktjs/facade'
import { carvedColumn, modillions, moulding, rampBalustrade, sweep, vaseBalustrade } from 'konstruktjs/classical'

/** A small made-up portico of Corinthian columns, an Ionic pair beside it and a stair with a climbing balustrade. */
export function portico() {
  const m = new FacadeMesh(), f = new Frame([-4, 0], [4, 0]), top = 5.4
  m.box(f, 0, 8, 0, 1, -3, .6, 'plinth'); m.face(new Frame([-4, -2.4], [4, -2.4]), [[0, 1], [8, 1], [8, top + 1.2], [0, top + 1.2]], 'stone')
  for (const s of [.6, 2.9, 5.1, 7.4]) carvedColumn(m, f.at(s, 1, 0), { height: top - 1, radius: .21, carving: 'carved' })
  const line = [[-4, -2.4], [-4, .28], [4, .28], [4, -2.4]]
  m.run(line, [[-.5, 0], ...moulding([0, 0], [0, .14], [.02, .14], [.02, .3], ['reversa', .06, .37], [.06, .4], [0, .4], [0, .78]), [-.5, .78]], 'stone', { y: top })
  m.run(line, moulding([0, 0], ['ovolo', .05, .05], [.05, .06], [.05, .26], ['cove', .1, .3], [.4, .3], [.4, .42], [.43, .43], ['recta', .54, .56], [.54, .59], [0, .63]), 'stone', { y: top + .78 })
  const e = new Frame([-4, .28], [4, .28]); modillions(m, e, 0, 8, top + 1.08, { reach: .33, width: .13, height: .13, d: .05, zone: 'stone' }); dentils(m, e, 0, 8, top + .7, { width: .07, height: .07, depth: .05, pitch: .13 })
  m.box(f, 0, 8, top, top + .1, -2.45, -.2, 'stone'); m.box(f, 0, 8, top + 1.41, top + 1.5, -2.6, .2, 'stone'); vaseBalustrade(m, f, .3, 7.7, top + 1.5, { height: .9 })
  for (const x of [5.6, 7.4]) carvedColumn(m, { x, y: 0, z: -.4 }, { height: 4, radius: .2, order: 'ionic', carving: 'carved' })
  m.box(new Frame([5.1, -.4], [7.9, -.4]), 0, 2.8, 4, 4.5, -.3, .3, 'stone')
  // stair in front
  const n = 6; for (let i = 0; i < n; i++) m.box(new Frame([1.4 + i * .36, .6], [1.76 + i * .36, .6]), 0, .36, 0, 1 - i / n, 0, 1.9, 'plinth')
  const side = new Frame([1.4, 2.62], [3.56, 2.62]); vaseBalustrade(m, side, 0, 2.16, 1, { rise: -1, height: .9 }); m.slab(side, [[0, 0], [2.16, 0], [0, 1]], -.15, .15, 'plinth', { back: true })
  curvedFlight(m); return m
}
/** Quarter turn of six steps up to the left side of the portico. */
function curvedFlight(m) {
  const n = 6, h = 1 / n, inner = .8, outer = 2.2, at = (r, t, y) => { const a = Math.PI / 2 * t / n; return new THREE.Vector3(-4 - r * Math.cos(a), y, -r * Math.sin(a)) }
  for (let i = 0; i < n; i++) {
    const y = (i + 1) * h, a = at(outer, i, y), b = at(inner, i, y)
    m.polygon([a, b, at(inner, i + 1, y), at(outer, i + 1, y)], 'stone'); m.polygon([at(outer, i, y - h), at(inner, i, y - h), b, a], 'stone')
  }
  for (const r of [inner, outer]) {
    const line = Array.from({ length: 8 * n - 7 }, (_, i) => at(r, i / 8, (i / 8 + 1) * h)), foot = p => new THREE.Vector3(p.x, 0, p.z)
    m.loft(line.map(p => r === outer ? [p, foot(p)] : [foot(p), p]), 'plinth')
    sweep(m, line, [[.12, -.16], [.12, .06], [-.12, .06], [-.12, -.16]], 'stone'); rampBalustrade(m, line.map(p => p.clone().setY(p.y + .05)), { height: .9, cap: 'wood' })
  }
}
const finishes = createFacadeFinishes({ stone: 0xcfc3a6 }).materials, carved = Object.assign(finishes.stone.clone(), { vertexColors: true, name: 'carved' }), scene = new THREE.Scene(), renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82; document.body.append(renderer.domElement)
scene.background = new THREE.Color(0xb9c4cc); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5
const sun = new THREE.DirectionalLight(0xfff0d8, 3.4); sun.position.set(-9, 16, 14); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = .02; Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -8, far: 50 })
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8c8678 })); ground.receiveShadow = true
const mesh = portico(); scene.add(sun, ground, mesh.toGroup({ ...finishes, carved }))
const q = new URLSearchParams(location.search), list = (key, or) => (q.get(key) ?? or).split(',').map(Number), camera = new THREE.PerspectiveCamera(35, 1, .05, 200), controls = new OrbitControls(camera, renderer.domElement)
camera.position.set(...list('eye', '-5,4.6,17')); controls.target.set(...list('look', '1.4,3.6,0')); controls.update()
const draw = () => renderer.render(scene, camera), fit = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); draw() }
controls.addEventListener('change', draw); addEventListener('resize', fit); fit(); document.documentElement.dataset.ready = mesh.triangles
