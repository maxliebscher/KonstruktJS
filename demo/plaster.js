import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import * as F from 'konstruktjs/facade'
import * as P from 'konstruktjs/plaster'

const q = new URLSearchParams(location.search), form = document.querySelector('#panel'), renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; document.body.prepend(renderer.domElement)
if (q.has('plain')) document.body.classList.add('plain')
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1, .05, 400), controls = new OrbitControls(camera, renderer.domElement)
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture
const sun = new THREE.DirectionalLight(0xfff4e6, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .02; Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -4, far: 60 }); const sky = new THREE.HemisphereLight(0xd3e2f2, 0x9c917c, 1); scene.add(sun, sun.target, sky)
const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8d8778, roughness: 1 })); ground.receiveShadow = true; scene.add(ground)
const set = P.createPlasterSet(), finishes = F.createFacadeFinishes({ size: 256, sash: 0xd8d2c4 }), sills = new THREE.MeshStandardMaterial({ color: 0xb8ab92, roughness: .95 })

/** Two fronts round a corner with two windows and a small arched one, x from -width to 0. */
function house(plaster, { trim, width = 6, height = 4.6, x = 0, streak = .6 } = {}) {
  const group = new THREE.Group(), front = new F.Frame([-width, 0], [0, 0]), side = new F.Frame([0, 0], [0, -4]), y = 1.05, out = .06 + (plaster.ashlar?.rise ?? 0), windows = width > 4 ? [{ s: 1.5, y, w: 1.05, h: 1.9 }, { s: 4.15, y, w: 1.05, h: 1.9 }] : [{ s: width / 2, y, w: 1.05, h: 1.9 }], arch = { s: 1.7, y: 1.5, w: .9, h: 1.5, head: q.get('arch') ?? 'round' }, round = arch.head === 'round', rise = arch.w * (round ? .5 : .87)
  const rect = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]], walls = [
    P.createPlasterWall({ frame: front, outline: rect(width, height), holes: windows.map(F.openingOutline), plaster, reveal: .24, corners: [{ s: width, normal: [1, 0, 0] }] }),
    P.createPlasterWall({ frame: side, outline: rect(4, height), holes: [F.openingOutline(arch)], plaster, reveal: .24, corners: [{ s: 0, normal: [0, 0, 1], strip: false }], arches: [{ s: arch.s, y: arch.y + arch.h - rise, r: arch.w / 2, rise }] })
  ], mesh = new F.FacadeMesh()
  for (const o of windows) { F.windowLights(mesh, front, o, { cols: 2, rows: [.66], stone: 'sash', mullion: .09, transom: .09, stoneDepth: .07, d: -.2 }); mesh.box(front, o.s - o.w / 2 - .06, o.s + o.w / 2 + .06, o.y - .07, o.y, -.2, out, 'stone') }
  F.windowLights(mesh, side, arch, { cols: 2, rows: [.6], stone: 'sash', mullion: .08, transom: .08, stoneDepth: .07, bars: 0, d: -.2 }); mesh.box(side, arch.s - .5, arch.s + .5, arch.y - .06, arch.y, -.2, out, 'stone')
  const dirt = P.createSillStreaks([...windows.map(o => ({ frame: front, s: o.s, y: o.y - .07, w: o.w + .1, h: .95, d: out - .01 })), { frame: side, s: arch.s, y: arch.y - .06, w: .98, h: 1.2, d: out - .01 }], { strength: streak })
  group.add(...walls.map(w => w.group), mesh.toGroup({ ...finishes.materials, stone: sills }), dirt.mesh); group.position.x = x
  return { group, walls, dirt, update: () => walls.forEach(w => w.update(camera)), triangles: walls.reduce((n, w) => n + w.triangles.near, 0), dispose() { walls.forEach(w => w.dispose()); dirt.dispose(); group.removeFromParent() } }
}

const field = name => form.elements[name], ages = Object.keys(P.plasterWeathering.new), pick = document.querySelector('[name=finish]')
for (const name of P.plasterNames) pick.add(new Option(`${name} · ${P.plasterFinishes[name].german}`, name))
for (const k of ages) document.querySelector('#ages').insertAdjacentHTML('beforeend', `<label>${k}<input type="range" name="age-${k}" min="0" max="1" step=".05"></label>`)
for (const k of ['finish', 'view', 'light', 'detail', 'weathering']) if (q.has(k)) field(k).value = q.get(k)
if (!q.has('weathering')) field('weathering').value = 'light'
if (!q.has('finish')) field('finish').value = 'combed'
const mixture = () => { for (const k of ages) field('age-' + k).value = q.get(k) ?? P.plasterWeathering[field('weathering').value][k] }
mixture()
let houses = [], plasters = []
function build() {
  for (const h of houses) h.dispose(); for (const p of plasters) p.dispose(); houses = []; plasters = []
  const age = Object.fromEntries(ages.map(k => [k, Number(field('age-' + k).value)])), view = field('view').value, detail = view === 'all' ? 'low' : field('detail').value, make = (finish, seed = 1, ground = 0) => { const a = P.plasterFinishes[finish].ashlar, p = P.createPlaster({ finish, ground, ...(a ? { ashlar: { length: 2 / Math.round(2 / a.length) } } : {}),  age, detail, seed, shared: set, masonry: q.get('masonry') ?? 'brick', turn: Number(q.get('turn') ?? 0), ...(q.has('colour') ? { colour: Number('0x' + q.get('colour')) } : {}) }); plasters.push(p); return p }
  if (view === 'all') P.plasterNames.forEach((name, i) => houses.push(house(make(name, i + 1, (2 - (i >> 3)) * 4), { width: 3, height: 4, x: (i % 8) * 3 - 9 }))), houses.forEach((h, i) => { h.group.position.y = (2 - (i >> 3)) * 4 })
  else if (view === 'row') { const p = make(field('finish').value); for (let i = 0; i < 10; i++) houses.push(house(p, { x: -i * 6, streak: age.runoff })) }
  else houses.push(house(make(field('finish').value), { streak: age.runoff }))
  scene.add(...houses.map(h => h.group))
  const f = P.plasterFinishes[field('finish').value]; document.querySelector('#about').textContent = `${f.german}, ${f.span[0]} to ${Math.min(f.span[1], 2026)}, most common ${f.peak[0]} to ${f.peak[1]}${f.sure ? '' : ' (approximate)'}`
}
const views = { eye: [[-1.2, 1.65, 3.6], [-2.6, 1.6, 0]], near: [[-1.9, 1.62, 1.15], [-1.3, 1.5, 0]], corner: [[2, 1.7, 2.1], [-.3, 1.5, -.3]], far: [[-1, 1.7, 17], [-2.6, 2.2, 0]], row: [[3, 1.65, 2.6], [-14, 1.8, 0]], all: [[-3.5, 4, 25], [-3.5, 5.4, 0]] }
function look() { const [a, b] = views[field('view').value]; camera.position.set(...(q.get('eye')?.split(',').map(Number) ?? a)); controls.target.set(...(q.get('look')?.split(',').map(Number) ?? b)); controls.update() }
function light() {
  const graze = field('light').value === 'graze'; sun.position.set(...(graze ? [-14, 5.5, 1.9] : [-7, 9, 10])); if (field('view').value === 'corner' && graze) sun.position.set(-9, 6, 1.6)
  sun.intensity = graze ? 5.4 : 2.4; sky.intensity = graze ? .85 : 1.35; scene.environmentIntensity = .12; scene.background = new THREE.Color(graze ? 0x98a7b8 : 0xb7c6d2); renderer.toneMappingExposure = .95
}
function draw() { for (const h of houses) h.update(); renderer.render(scene, camera); document.querySelector('#cost').textContent = `${renderer.info.render.triangles.toLocaleString('en')} triangles, ${renderer.info.render.calls} draw calls, ${(set.bytes / 1048576).toFixed(1)} MB plaster textures`; document.documentElement.dataset.ready = 'yes' }
let waiting = false; const later = () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; draw() }) } }
function size() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); later() }
form.addEventListener('input', e => { if (e.target.name === 'weathering') mixture(); if (e.target.name === 'view') look(); light(); build(); later() })
form.addEventListener('submit', e => e.preventDefault()); controls.addEventListener('change', later); addEventListener('resize', size)
Object.assign(globalThis, { lab: { P, F, THREE, scene, camera, controls, renderer, draw, get houses() { return houses }, get plasters() { return plasters } } })
build(); look(); light(); size()
