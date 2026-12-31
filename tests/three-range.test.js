import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { realpathSync } from 'node:fs'
import { delimiter, resolve } from 'node:path'
import { build } from 'esbuild'

// A bundler rejects a named import that Three no longer has, plain Node only
// when that module runs. THREE_BUILDS lists further copies of Three, so the
// whole peer range can be checked: THREE_BUILDS=/a/three:/b/three npm test
const builds = [resolve('node_modules/three'), ...(process.env.THREE_BUILDS ?? '').split(delimiter).filter(Boolean)].map(p => realpathSync(p))
const { exports } = JSON.parse(await readFile('package.json', 'utf8'))

for (const root of builds) {
  const { version } = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'))
  test('every public entry bundles with three ' + version, async () => {
    const from = { name: 'three', setup(b) {
      b.onResolve({ filter: /^three(\/|$)/ }, a => a.pluginData ? null : b.resolve(a.path, { resolveDir: root, kind: a.kind, pluginData: true }))
    } }
    const result = await build({ entryPoints: Object.values(exports).map(e => e.import), plugins: [from], outdir: 'unused',
      bundle: true, splitting: true, format: 'esm', target: 'es2022', write: false, metafile: true, logLevel: 'silent' })
    assert.equal(result.warnings.length, 0)
    const inputs = Object.keys(result.metafile.inputs).filter(p => /three\.(core|webgpu|module)\.js$/.test(p))
    assert.ok(inputs.length && inputs.every(p => resolve(p).startsWith(resolve(root))), 'only the chosen copy of Three')
    // Painting in a worker must not carry the renderer along.
    const worker = Object.entries(result.metafile.outputs).find(([, o]) => o.entryPoint === 'src/rooms/worker.js')
    const size = worker[1].bytes + worker[1].imports.reduce((n, i) => n + result.metafile.outputs[i.path].bytes, 0)
    assert.ok(size < 60000 && !worker[1].imports.some(i => result.metafile.outputs[i.path].inputs['node_modules/three/build/three.core.js']))
  })
}

test('an application can import the room worker without a name', async () => {
  const result = await build({ stdin: { contents: "import 'konstruktjs/rooms/worker'", resolveDir: '.' }, bundle: true, format: 'esm', write: false, logLevel: 'silent' })
  assert.equal(result.warnings.length, 0)
  assert.ok(/onmessage/.test(result.outputFiles[0].text))
})
