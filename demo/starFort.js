import * as THREE from 'three'
import { Stonework, starFort, createCastleMaterials, planeMap } from 'konstruktjs/castle'

const sites = [{}, { sides: 6, ravelins: true, orillons: true },
  { outline: [[-150, -260], [178, -244], [331, -20], [182, 232], [-106, 291], [-305, 61]], wet: false, ravelins: true }]
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(54, 1, .1, 3500)
const renderer = new THREE.WebGLRenderer({ antialias: true })
document.body.append(renderer.domElement)
scene.background = new THREE.Color(0xcddde2)
scene.fog = new THREE.FogExp2(0xcddde2, .00032)
const sun = new THREE.DirectionalLight(0xffeed6, 2.4)
sun.position.set(-350, 480, -330)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
sun.castShadow = true
sun.shadow.mapSize.set(1536, 1536)
sun.shadow.normalBias = .055
scene.add(sun.target, sun, new THREE.HemisphereLight(0xdceeff, 0xf3dbbb, 1.65))
const materials = createCastleMaterials()
const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshStandardMaterial({ color: 0x929354 }))
ground.rotation.x = -Math.PI / 2
ground.position.y = -4.02
scene.add(ground)
const select = document.querySelector('select'), buttons = document.querySelectorAll('button')
let group, gate, span, salient, view = 0

function render() {
  const pos = (u, y, d) => gate(gate.length / 2 + u, y, d)
  const [eye, target] = [
    [[135, 940, -460], [0, 0, 0]],
    [pos(-36, 3.5, -span - 15), pos(15, 4, 0)],
    [pos(0, 1.7, -25), pos(0, 2.6, 0)],
    [pos(-32, 7.7, 7), pos(-9, 3, 37)],
    [salient(12, 3, -13), salient(0, 5, 0)]
  ][view]
  const radius = view ? 85 : 480
  sun.target.position.set(...target)
  sun.position.copy(sun.target.position).add(new THREE.Vector3(-420, 540, -280))
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, far: 1450 })
  sun.shadow.camera.updateProjectionMatrix()
  camera.position.set(...eye)
  camera.lookAt(...target)
  camera.near = view ? .1 : 50
  camera.aspect = innerWidth / innerHeight
  if (!view && camera.aspect < 1.15) camera.position.multiplyScalar(1.15 / camera.aspect)
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  renderer.render(scene, camera)
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === view))
}
function build() {
  if (group) {
    scene.remove(group)
    group.children.forEach(m => m.geometry.dispose())
  }
  const s = new Stonework(), plan = starFort(s, sites[select.selectedIndex])
  salient = planeMap(plan.trace[0], plan.trace[1])
  span = plan.fronts[0].ditch
  gate = planeMap(...plan.fronts[0].curtain)
  group = s.toGroup(materials)
  scene.add(group)
  render()
}
select.onchange = build
buttons.forEach((button, i) => { button.onclick = () => { view = i; render() } })
window.onresize = render
build()
