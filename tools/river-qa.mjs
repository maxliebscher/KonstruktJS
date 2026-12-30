import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { serve } from './server.mjs'

// Single-frame inspection of the studio on a hardware WebGL 2 context.
// The catalogue thumbnails are never overwritten by this check.
const output = 'test-results/river-gpu'
const views = [
  ['shipMill', [
    ['wheel', [-12.48,4.6,16.91], [-.5,1.8,4.1], 46],
    ['gallery-low', [-11.2,5.8,-13.6], [-.44,1.08,1.48], 49, -.28],
    ['gallery-high', [-11.2,5.8,-13.6], [-.44,1.08,1.48], 49, .32],
    ['landing-low', [-10,4.59,-10.65], [-1.42,.97,-4.43], 32, -.71],
    ['landing-high', [-10,4.59,-10.65], [-1.42,.97,-4.43], 32, .32],
    ['bearing', [-3.52,2.83,10.64], [0,1.91,8], 54],
    ['mill-room', [1.73,2.76,-1.03], [0,2.45,.04], 65],
    ['stone-nut', [-1.372,2.934,-.817], [-.51,3.147,-.098], 43, .04],
    ['bow', [-8.98,2.95,2], [-5.2,.69,.19], 48],
    ['hoist', [8.74,4.27,-6.14], [4.35,2.18,-2.61], 45]
  ]],
  ['ruinBridge', [
    ['river', [-4.4,6.1,54], [0,5.66,.35], 34],
    ['bank', [26.83,10.84,6.18], [-2.28,7.23,-1.7], 54],
    ['deck', [-8.3,10.48,.57], [8.83,9.3,.1], 48],
    ['pier', [-3.1,5.1,20.41], [8.46,5.96,1.65], 49],
    ['toll-house', [3.29,10.17,4.16], [8.39,10.1,-3.35], 49],
    ['crane-raised', [-4.8,11.31,11.6], [5.82,9.52,4.633], 30, 8.53],
    ['crane-low', [.1,2.44,11.2], [5.01,1.22,7.23], 31, .58],
    ['stairs', [23,7.6,-25], [12.4,5.23,-3.36], 45],
    ['underside', [.34,2,13], [1,6.9,-1.7], 51]
  ]],
  ['ruinBridge', [], 'plain'],
  ['quay', [['stair', [3.21,2.4,4.24], [0,.75,-.53], 36]]],
  ['quay', [], 'corner'], ['quay', [], 'inlet'], ['quay', [], 'straight'],
  ['landingStage', [['braces', [2.64,.72,4.76], [1,.5,.2], 36]]],
  ['weir', [['guides', [1.28,1.78,-1.47], [.24,.75,.03], 39]]],
  ['fishWeir', [['throat', [.9,3.54,3.14], [0,.3,4.81], 46]]]
]
const { url, close } = await serve()
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--disable-software-rasterizer'] })
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  await page.goto(url + '?plate&kind=shipMill')
  await page.waitForFunction(() => window.viewer?.frames > 0, null, { timeout: 45000 })
  const driver = await page.evaluate(() => {
    const gl = window.viewer.stage.renderer.getContext()
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
  })
  if (!driver || /swiftshader|llvmpipe|softpipe|software|basic render|warp\b|lavapipe/i.test(driver))
    throw new Error('Hardware acceleration could not be confirmed. Chrome reported ' + driver)
  console.log(driver)
  await mkdir(output, { recursive: true })
  for (const [kind, shots, preset] of views) {
    for (const shot of [['full'], ...shots, ['low']]) {
      const file = [kind, preset, shot[0]].filter(Boolean).join('-') + '.png'
      const image = await page.evaluate(async ({ kind, preset, shot }) => {
        const [name, eye, target, fov, level] = shot, viewer = window.viewer
        if (name === 'full') window.select(kind, 'design', preset)
        if (name === 'low') {
          const recipe = structuredClone(viewer.stage.recipe)
          recipe.options.detail = 'low'
          viewer.build(recipe, true)
        }
        const { renderer, camera, scene, lot } = viewer.stage
        const view = camera.clone(), model = viewer.current
        if (model.plan.kind !== kind || (name === 'low' && model.plan.detail !== 'low'))
          throw new Error('Unexpected studio selection for ' + kind)
        if (eye) {
          view.position.set(...eye)
          view.lookAt(...target)
          view.fov = fov
          view.updateProjectionMatrix()
        }
        let rig
        try {
          if (level !== undefined) {
            const { createMotionRig } = await import('/src/index.js')
            rig = createMotionRig(model)
            if (kind === 'ruinBridge') rig.set({ basket: level })
            else rig.advance(level < 0 ? 1 : 3.2, 1.8, level)
            model.group.visible = false
            scene.add(rig.group)
            lot.setGates?.(rig.channels)
          }
          renderer.setClearColor(0xe6e5dc, 1)
          renderer.shadowMap.needsUpdate = true
          renderer.render(scene, view)
          if (renderer.getContext().isContextLost()) throw new Error('Lost WebGL context')
          return renderer.domElement.toDataURL('image/png').split(',')[1]
        } finally {
          if (rig) {
            rig.group.removeFromParent()
            rig.dispose()
            lot.setGates?.()
            model.group.visible = true
          }
        }
      }, { kind, preset, shot })
      if (errors.length) throw new Error(errors.join('\n'))
      await writeFile(output + '/' + file, Buffer.from(image, 'base64'))
      console.log(file)
    }
  }
  console.log('Saved to ' + output)
} finally {
  close()
  await browser?.close()
}
