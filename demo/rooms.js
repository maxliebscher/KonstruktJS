import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { roomsStreet, views } from './rooms-street.js'

const query = new URLSearchParams(location.search), canvas = document.querySelector('canvas')
const form = document.querySelector('form'), { view, evening, lit } = form.elements
const message = document.querySelector('#message')
// Put dusk at the middle of the slider and give twilight enough travel.
const curve = Math.log2(1 / .16)
if (query.has('clean')) document.body.classList.add('clean')
if (Object.hasOwn(views, query.get('view'))) view.value = query.get('view')
if (query.has('daylight')) evening.value = (1 - Math.max(0, Number(query.get('daylight'))) ** (1 / curve)) * 100
if (query.has('lit')) lit.value = Math.round(Number(query.get('lit')) * 100)

function failure(error) {
  message.hidden = false
  message.textContent = 'Could not draw the street. ' + (error.message ?? error)
  canvas.dataset.error = 'true'
  console.error(error)
}

async function start() {
  const renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL: query.get('backend') === 'gl' })
  renderer.onError = failure
  await renderer.init()
  const native = !!renderer.backend.isWebGPUBackend
  document.querySelector('#backend').textContent = native ? 'WebGPU' : 'WebGL 2 fallback · shadows off'
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.shadowMap.enabled = native
  const scene = new Scene(), camera = new PerspectiveCamera(43, 1, .05, 165)
  const controls = new OrbitControls(camera, canvas)
  controls.minDistance = 1.35; controls.maxDistance = 76
  controls.minAzimuthAngle = -1.1; controls.maxAzimuthAngle = 1.1
  controls.minPolarAngle = .32; controls.maxPolarAngle = Math.PI / 2 + .22
  controls.enablePan = false
  const street = roomsStreet(), sun = new DirectionalLight(0xffe6c6), fill = new HemisphereLight(0xe4efff, 0xdbc0a2)
  sun.position.set(-19, 22, 16)
  sun.castShadow = native
  Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 28, bottom: -21, near: .5, far: 86 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = .018
  sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true
  scene.add(street.group, sun, fill)
  const night = new Color(0x121e32), day = new Color(0xb7d2dc)
  scene.background = night.clone()

  let pending = 0, last = -Infinity, frames = 0
  function draw(now) {
    if (now - last < 1000 / 30 - .5) { pending = requestAnimationFrame(draw); return }
    last = now; pending = 0
    try { renderer.render(scene, camera) } catch (error) { failure(error); return }
    if (canvas.dataset.error) return
    document.body.dataset.frames = ++frames
    message.hidden = true
    canvas.dataset.ready = 'true'
  }
  function invalidate() {
    delete canvas.dataset.ready
    if (!pending) pending = requestAnimationFrame(draw)
  }
  function light() {
    const daylight = (1 - evening.valueAsNumber / 100) ** curve, litShare = lit.valueAsNumber / 100
    street.rooms.setLighting({ daylight, litShare })
    form.querySelector('output').value = lit.value + '%'
    evening.setAttribute('aria-valuetext', Math.round(daylight * 100) + '% daylight')
    scene.background.copy(night).lerp(day, daylight ** 1.55)
    sun.intensity = 2.95 * daylight
    fill.intensity = .24 + 1.62 * daylight
    fill.color.set(0x758acc).lerp(day, Math.sqrt(daylight))
    invalidate()
  }
  function pose() {
    const { eye, target, fov } = views[view.value]
    camera.position.fromArray(eye)
    controls.target.fromArray(target)
    const aspect = { row: 16 / 9, fronts: 16 / 9, street: 1.1 }[view.value] ?? .85
    const half = Math.tan(fov * Math.PI / 360) * Math.max(1, aspect / camera.aspect)
    camera.fov = Math.min(100, Math.atan(half) * 360 / Math.PI)
    camera.updateProjectionMatrix()
    controls.update()
    invalidate()
  }
  function resize() {
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    pose()
  }
  controls.addEventListener('change', () => {
    if (camera.position.y < .35) {
      camera.position.y = .35
      camera.lookAt(controls.target)
    }
    invalidate()
  })
  view.addEventListener('change', pose)
  for (const button of form.querySelectorAll('button')) button.onclick = () => { evening.value = button.value; light() }
  evening.oninput = lit.oninput = light
  window.addEventListener('resize', resize)
  window.addEventListener('pagehide', event => {
    if (event.persisted) return
    cancelAnimationFrame(pending)
    window.removeEventListener('resize', resize)
    controls.dispose(); street.dispose(); sun.shadow.dispose(); renderer.dispose()
  })
  resize()
  light()
}

start().catch(failure)
