import { fields } from './fort-fields.js'
import { daylight, contactPass } from './fort-light.js'
import * as THREE from 'three'
import { Stonework, starFort, reflectFortWater, offset, createCastleMaterials, planeMap } from 'konstruktjs/castle'

const sites = [{ town: 'dense' }, { town: 'dense', sides: 6, ravelins: true, orillons: true },
  { outline: [[-150, -260], [178, -244], [331, -20], [182, 232], [-106, 291], [-305, 61]], wet: false, ravelins: true, town: 'dense' }]
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(54, 1, .1, 3500)
const renderer = new THREE.WebGLRenderer({ antialias: true })
document.body.append(renderer.domElement)
scene.background = new THREE.Color(0xcddde2)
scene.fog = new THREE.FogExp2(0xcddde2, .00032)
const { sun, sky } = daylight(scene), draw = contactPass(renderer, scene, camera)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
const materials = createCastleMaterials()
// Oxidised iron needs some diffuse response without an environment map.
materials.iron.color.set(0x515254)
materials.iron.metalness = .38
let terrain, boundary, releaseWater
const select = document.querySelector('select'), buttons = document.querySelectorAll('button')
let group, gate, span, covered, parade, salient, view = 0

function render() {
  const pos = (u, y, d) => gate(gate.length / 2 + u, y, d)
  const n = Math.round(salient.length / 13), gun = (Math.floor(n / 2) + .5) * salient.length / n
  const [eye, target] = [
    [[162, 565, -635], [20, 0, -76]],
    [pos(-36, 3.5, -span - 15), pos(15, 4, 0)],
    [pos(0, 1.7, -25), pos(0, 2.6, 0)],
    [pos(-32, 7.7, 7), pos(-9, 3, 37)],
    [salient(12, 3, -13), salient(0, 5, 0)],
    [parade(-25, 1.77, -26), parade(13, 6, 48)],
    [parade(46, 1.74, -71), parade(102, 3.3, -69)],
    [salient(gun - 3.5, 7.7, 9.2), salient(gun, 7.22, 4.25)],
    [covered(5, 1.7, -3.4), covered(42, 1.6, -1.5)]
  ][view]
  sky.visible = view !== 0
  camera.zoom = 1
  scene.fog.density = view ? .00175 : .00025
  const radius = view ? 80 : 490
  sun.target.position.set(...target)
  sun.position.copy(sun.target.position).add(new THREE.Vector3(-700, 247, -120))
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, far: 1660 })
  sun.shadow.camera.updateProjectionMatrix()
  camera.position.set(...eye)
  camera.lookAt(...target)
  camera.near = view ? .1 : 50
  camera.aspect = innerWidth / innerHeight
  if (!view) {
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    let extent = 0
    for (const [x, z] of boundary) {
      const p = new THREE.Vector3(x, -4, z).project(camera)
      extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y))
    }
    camera.zoom = .85 / extent
  }
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
  draw(innerWidth, innerHeight)
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === view))
}
function build() {
  if (group) {
    releaseWater?.()
    scene.remove(group, terrain)
    for (const mesh of terrain.children) {
      if (mesh.isGroup) {
        mesh.children.forEach(m => m.geometry.dispose())
        continue
      }
      mesh.dispose?.()
      mesh.geometry.dispose()
      mesh.material.map?.dispose()
      mesh.material.dispose()
    }
    group.children.forEach(m => m.geometry.dispose())
  }
  const s = new Stonework(), plan = starFort(s, sites[select.selectedIndex])
  salient = planeMap(plan.trace[0], plan.trace[1])
  span = plan.fronts[0].ditch
  gate = planeMap(...plan.fronts[0].curtain)
  parade = planeMap(plan.court.centre, plan.fronts[0].curtain[1].map((v, i) => plan.court.centre[i] + v - plan.fronts[0].curtain[0][i]))
  covered = planeMap(plan.counter[0], plan.counter[1])
  boundary = offset(plan.counter, 46)
  terrain = fields(gate, span, plan, materials)
  scene.add(terrain)
  group = s.toGroup(materials)
  releaseWater = reflectFortWater(group, plan)
  scene.add(group)
  render()
}
select.onchange = build
buttons.forEach((button, i) => { button.onclick = () => { view = i; render() } })
window.onresize = render
build()
