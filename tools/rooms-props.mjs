// Bake the two meshes, sett courses and three sky samples from the pinned
// public libraries. No rigs, plant generators or weather simulation at load.
import { readFile, writeFile } from 'node:fs/promises'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, LinearSRGBColorSpace, Mesh, MeshStandardMaterial } from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildObject, planObject } from 'alltagjs/market'
import { createWeather } from 'allweatherjs/weather'
import { createPaving } from 'groundsjs/paving'
import { createPlantGeometry } from 'weedsjs/geometry'

const props = new Group()
function surface(g) {
  const out = new BufferGeometry()
  for (const key of ['position', 'normal', 'color']) out.setAttribute(key, g.getAttribute(key).clone())
  out.setIndex(g.index.clone())
  return out
}
function add(name, parts, params) {
  const g = mergeGeometries(parts)
  const colour = Uint8ClampedArray.from(g.attributes.color.array, c => 255 * c)
  g.setAttribute('color', new BufferAttribute(new Uint8Array(colour.buffer), 3, true))
  const mesh = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, ...params }))
  mesh.name = name
  props.add(mesh)
}

const cart = buildObject(planObject('handcart', { seed: 104 }), { lod: 'far' })
cart.group.updateMatrixWorld(true)
add('handcart', cart.group.children.map(o => surface(o.geometry).applyMatrix4(o.matrixWorld)), { roughness: .8 })
cart.dispose()

const clump = [
  ['lavender', 0, 0, 0], ['oxeyeDaisy', -.17, -.02, .7], ['cornflower', .12, -.04, 2.8],
  ['poppy', -.08, .05, -.62], ['oxeyeDaisy', .11, .13, 1.8]
]
add('flowers', clump.map(([name, x, z, turn]) => {
  const g = createPlantGeometry(name, { lod: 'far', maturity: .74, growth: 1 })
  return surface(g).rotateY(turn).translate(x, 0, z)
}), { side: DoubleSide, roughness: .92 })

// Preserve the course plan and quarry colours, without drawing a box for
// every stone in the square. Each pair ends a run of 12.5 mm cells.
function courses() {
  const rows = Array.from({ length: 24 }, () => [])
  const paving = createPaving({ line: [[0, 0], [12.8, 0]], band: [0, 3.6], bond: 'along',
    kind: 'setts', seed: 113, tilt: 0, gap: .01, material: new MeshStandardMaterial() })
  for (const { matrix, colour } of paving.stones) {
    const e = matrix.elements, end = e[12] + (e[0] + .01) / 2
    rows[Math.floor(e[14] / .15)].push(Math.round(80 * end), colour.getHex(LinearSRGBColorSpace))
  }
  for (const row of rows) row[row.length - 2] = 1024
  paving.dispose()
  paving.material.dispose()
  return rows
}

// Expose the same clear-air horizon for three times of day. Low sunlight
// tints the horizon at dusk while the upper sky keeps its blue light.
function skies() {
  const sample = hour => createWeather({ hour, day: 225, latitude: 46, preset: 'fair' }).state
  const rgb = ({ r, g, b }) => new Color(r, g, b)
  const night = rgb(sample(23).horizon), dusk = sample(18.5), day = rgb(sample(15).horizon)
  const white = new Color(0xffffff)
  const stops = [
    [night.clone().multiplyScalar(5).addScalar(.039), rgb(dusk.horizon).lerp(rgb(dusk.tint), .66).multiplyScalar(1.1), day.clone().lerp(white, .77)],
    [night.clone().multiplyScalar(3.35), rgb(dusk.horizon).multiplyScalar(.69), day.clone().lerp(white, .2)],
    [night, night.clone().multiplyScalar(4.65), day.clone().multiplyScalar(.574)]
  ]
  return stops.map(row => row.map(c => c.getHex()))
}

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const { devDependencies } = JSON.parse(await readFile(new URL('../package.json', import.meta.url)))
const license = await readFile(new URL('../LICENSE', import.meta.url), 'utf8')
const exporter = new GLTFExporter()
exporter.register(writer => ({ afterParse() {
  const { alltagjs, weedsjs, groundsjs, allweatherjs } = devDependencies
  writer.json.asset.extras = { alltagjs, weedsjs, license, groundsjs, allweatherjs }
  writer.json.scenes[0].extras = { courses: courses(), sky: skies() }
} }))
const data = await exporter.parseAsync(props, { binary: true })
await writeFile(new URL('../demo/rooms-props.glb', import.meta.url), new Uint8Array(data))
