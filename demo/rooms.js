import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, PerspectiveCamera, PointLight, Scene, TSL, WebGPURenderer } from 'three/webgpu'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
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

// Work the lime coat alongside the room paintings. When workers are
// blocked the finishes generate the same two fields on the main thread.
function prepareCoat() {
  let worker
  try { worker = new Worker(new URL('./rooms-plaster.js', import.meta.url), { type: 'module' }) }
  catch { return }
  return new Promise(resolve => {
    worker.onmessage = event => resolve(event.data)
    worker.onerror = event => { event.preventDefault(); worker.terminate(); resolve() }
  })
}

async function start() {
  const renderer = new WebGPURenderer({ canvas, antialias: true, forceWebGL: query.get('backend') === 'gl' })
  renderer.onError = failure
  // Start loading the two static props and requesting the adapter while
  // the CPU works through the shared room paintings and construction.
  const ready = Promise.all([
    new GLTFLoader().loadAsync(new URL('./rooms-props.glb', import.meta.url).href),
    renderer.init()
  ])
  const street = roomsStreet({ spill: query.get('spill') !== '0', coat: prepareCoat() })
  const [{ scene: props }] = await ready
  await street.ready
  street.placeProps(props)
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
  if (query.has('dayExposure')) street.rooms.setLighting({ dayExposure: Number(query.get('dayExposure')) })
  const sun = new DirectionalLight(), fill = new HemisphereLight()
  sun.position.set(-21, 17, 14)
  sun.castShadow = native
  Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 28, bottom: -21, near: .5, far: 86 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = .018
  sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true
  const lantern = new PointLight(0xffbb77, 0, 5.6)
  lantern.position.copy(street.lamp.centre)
  scene.add(street.group, sun, fill, lantern)
  // Three AllWeatherJS samples. Keep the low peach light near the roofline,
  // leaving the slates and chimneys in silhouette against the cooler sky.
  const { mix, positionWorldDirection, smoothstep, uniform } = TSL
  const horizon = uniform(new Color()), middle = uniform(new Color()), upper = uniform(new Color())
  const y = positionWorldDirection.y
  scene.backgroundNode = mix(mix(horizon, middle, smoothstep(-.025, .535, y)), upper, smoothstep(.28, .89, y))
  const { sky } = props.userData
  const palette = [
    [horizon.value, ...sky[0]],
    [middle.value, ...sky[1]],
    [upper.value, ...sky[2]],
    [sun.color, 0x7d92bf, 0xffc28e, 0xffecd3],
    [fill.color, 0x95ace5, 0xa3bcdf, 0xe4efff],
    [fill.groundColor, 0x726562, 0xc3a598, 0xe1d0b9]
  ].map(([target, ...colours]) => [target, ...colours.map(hex => new Color(hex))])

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
    const lampLevel = Math.min(1, Math.max(0, (.31 - daylight) / .23))
    street.lamp.level.value = lampLevel
    lantern.intensity = 6.4 * lampLevel
    form.querySelector('output').value = lit.value + '%'
    evening.setAttribute('aria-valuetext', Math.round(daylight * 100) + '% daylight')
    const dawn = Math.min(1, daylight / .16), noon = Math.max(0, (daylight - .16) / .84)
    for (const [out, night, dusk, day] of palette) out.lerpColors(night, dusk, dawn).lerp(day, noon)
    sun.intensity = .14 + .48 * dawn + 2.08 * noon
    fill.intensity = .63 + .38 * dawn + .71 * noon
    invalidate()
  }
  function pose() {
    const { eye, target, fov, lift = 0 } = views[view.value]
    camera.position.fromArray(eye)
    controls.target.fromArray(target)
    const aspect = { row: 16 / 9, fronts: 16 / 9, street: 1.1 }[view.value] ?? .85
    const half = Math.tan(fov * Math.PI / 360) * Math.max(1, aspect / camera.aspect)
    camera.fov = Math.min(100, Math.atan(half) * 360 / Math.PI)
    // A shifted lens frames the upper storeys with parallel verticals.
    camera.clearViewOffset()
    if (lift) {
      const shift = lift * Math.tan(fov * Math.PI / 360) / Math.tan(camera.fov * Math.PI / 360)
      camera.setViewOffset(innerWidth, innerHeight, 0, -shift * innerHeight, innerWidth, innerHeight)
    }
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
