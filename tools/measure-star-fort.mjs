import { cpus } from 'node:os'
import { MeshBasicMaterial, REVISION } from 'three'
import { Stonework, starFort } from '../src/castle/index.js'

console.log(cpus()[0].model, process.version, 'Three r' + REVISION)
const material = new MeshBasicMaterial(), materials = new Proxy({}, { get: () => material })
for (const detail of ['full', 'low', 'far']) {
  const times = []
  let triangles, calls
  for (let i = 0; i < 12; i++) {
    const start = performance.now(), s = new Stonework()
    starFort(s, { sides: 6, orillons: true, ravelins: true, town: 'dense', detail })
    const group = s.toGroup(materials)
    if (i) times.push(performance.now() - start)
    triangles = 0
    calls = group.children.length
    for (const mesh of group.children) {
      triangles += mesh.geometry.index.count / 3
      mesh.geometry.dispose()
    }
  }
  times.sort((a, b) => a - b)
  console.log(detail, triangles, 'triangles,', calls, 'single-pass calls,', times[5].toFixed(1), 'ms median')
}
