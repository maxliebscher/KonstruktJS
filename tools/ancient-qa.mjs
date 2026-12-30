import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { Vector3 } from 'three'
import { buildStructure } from 'konstruktjs'
import { example, modelOptions, terrain } from '../demo/catalog.js'
import { serve } from './server.mjs'

const width = 2400, height = 1500
const output = process.argv.includes('--compare') ? 'test-results/ancient-gpu-compare' : 'test-results/ancient-gpu'

// Fixed close cameras in survey space. Use the same overview and lens
// for the three detail levels and the individual phases of a mechanism.
export const subjects = [
  ['fallenCapital', undefined, [-.345,.24,1], [
    ['close',[-1.28,3.8,5.09],[.002,2.78,3.02],50],
    ['leaf',[-1.075,3.017,3.993],[-.92,2.425,3.164],56],
    ['curl',[-.582,2.753,4.18],[-.119,2.058,3.576],54],
    ['return',[-2.8,3.7,6.43],[-.83,2.08,2.68],49],
    ['volute',[2.24,5.8,5.7],[1.68,4.3,2.68],44],
    ['abacus',[10.4,8.52,6.35],[2.65,2.73,.14],47],
    ['seat',[6,2.1,5.63],[3.8,.4,.22],34]
  ]],
  ['fallenCapital','sockets',[1,.29,.38],[['close',[6.26,3.41,2.81],[2.94,2.32,0],39]]],
  ['fallenCapital','platform',[1,.47,.77],[['close',[5.01,2.17,3.05],[3.19,2.54,.532],32]]],
  ['fallenCapital','shelter',[1,.39,.57],[['close',[8.76,4.91,4.72],[4.15,3.62,.31],37]]],
  ['columnDrum',undefined,[.79,.641,1],[['close',[2.81,5.3,4.14],[.56,3.8,1.58],47]]],
  ['columnDrum','fallen',[-.88,.27,1],[['close',[-5.48,3.64,2.11],[-1.65,2.1,0],42]]],
  ['columnDrum','platform',[.86,.582,1],[['close',[3.37,4.52,3.54],[1.84,4.16,.41],36]]],
  ['entablature',undefined,[.58,.39,1],[['close',[2.81,3.8,5.87],[.65,1.85,1.28],32]]],
  ['archSpringer',undefined,[.58,.33,1],[['close',[5.41,9.69,5.87],[.65,5.86,1.28],32]]],
  ['treadwheelCrane',undefined,[.61,.223,1],[
    ['close',[-5.66,4.96,-5.22],[-1.71,3.3,.16],32],
    ['brake',[-3.17,4.24,-3.18],[-1.85,3.2,-1.23],32],
    ['wheel',[1.8,4.69,6.34],[-1.63,3.28,1.56],33],
    ['tackle',[3.87,2.84,3.81],[3.32,2.12,.009],31]
  ]],
  ['lineShaft',undefined,[.655,.392,-1],[
    ['close',[1.71,3.291,2.69],[-1.854,1.861,.692],37],
    ['race',[-9,3.8,4.95],[-3.24,1.59,1.13],49],
    ['paddles',[-4.387,.623,2.887],[-3.19,.079,1.736],45],
    ['mesh',[-1.72,2.966,-.18],[-1.849,1.969,.205],34],
    ['pitman',[3.31,1.33,-2.91],[3.23,1.372,.02],42],
    ['hammer',[2.81,3.001,-4.67],[.27,1.551,-1.7],47],
    ['saw',[8.61,3.53,2.85],[3.69,2.08,0],44]
  ]],
  ['houseHoist',undefined,[1,.281,.691],[
    ['close',[5.56,5.1,3.99],[1.68,4.35,.04],39],
    ['windlass',[3.04,4.82,.8],[1.49,4.18,-.034],39],
    ['brake',[4.57,5.49,-4.65],[1.71,4.29,-.39],38]
  ]]
]

function fit(model, dir, underside = false) {
  const view = new Vector3(...dir).normalize(), right = new Vector3(view.z,0,-view.x).normalize()
  const vertical = view.clone().cross(right), p = new Vector3()
  const fov = 28, ty = Math.tan(fov*Math.PI/360)*.837, tx = ty*width/height
  let left=Infinity, bottom=Infinity, top=-Infinity, edge=-Infinity, front=-Infinity, rear=Infinity
  const h = model.plan[model.plan.kind]
  const moving = new Set(h?.hookIds)
  model.group.updateMatrixWorld(true)
  function points(fn) {
    for(const mesh of model.group.children) {
      const attr = mesh.geometry.attributes.position
      for(let i=0;i<attr.count;i++) {
        p.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld)
        if(underside||p.y>=-.025)fn(p.dot(right),p.dot(vertical),p.dot(view))
      }
    }
    // Long posts can pass through grade with no vertex near it.
    // Include the measured contacts when fitting a ground-level view.
    if (!underside) for (const {position} of model.plan.footings) {
      p.copy(position)
      fn(p.dot(right),p.dot(vertical),p.dot(view))
    }
    // Include the lowered hook even when the studio starts at mid-lift.
    for (const part of model.plan.parts) if (moving.has(part.id)) {
      const {min,max}=part.bounds
      for (const x of [min.x,max.x]) for (const z of [min.z,max.z]) {
        p.set(x,min.y-h.lift,z)
        fn(p.dot(right),p.dot(vertical),p.dot(view))
      }
    }
  }
  points((x,y,z)=>{
    left=Math.min(left,x); edge=Math.max(edge,x)
    bottom=Math.min(bottom,y); top=Math.max(top,y)
    front=Math.max(front,z); rear=Math.min(rear,z)
  })
  const x=(left+edge)/2, y=(bottom+top)/2, z=(front+rear)/2
  const look = right.clone().multiplyScalar(x).addScaledVector(vertical,y).addScaledVector(view,z)
  let d=0
  points((u,v,w)=>{ d=Math.max(d,w-z+Math.max(Math.abs(u-x)/tx,Math.abs(v-y)/ty)) })
  return {eye:look.clone().addScaledVector(view,d).toArray(),look:look.toArray(),fov,underside}
}

export function inspectionViews(subject) {
  const [kind,preset,dir,details]=subject
  const recipe=example(kind,preset)
  const {points,slope}=recipe
  const m=buildStructure(kind,points,modelOptions(recipe),terrain(slope,kind,points,recipe.options))
  try {
    const overview=fit(m,dir)
    const below=kind==='houseHoist'||preset==='platform'||preset==='shelter'
      ? [1,-.564,.681] : [-.76,-.665,.81]
    const views=[
      {name:'overview',...overview},
      {name:'front',...fit(m,[.005,.12,Math.sign(dir[2])])},
      {name:'side',...fit(m,[kind==='fallenCapital'&&!preset?-1:1,.26,.183])},
      {name:'underside',...fit(m,below,true)},
      ...details.map(([name,eye,look,fov])=>({name,eye,look,fov}))
    ]
    const h=m.plan[kind]
    if (h?.drum || h?.shaft) {
      for (let i=0;i<4;i++) {
        // Include both dead centres of the saw and the crest of the hammer.
        const pose=h.shaft?{wheel:[0,10,22.5,67.5][i]}:{lift:h.maxLift*i/3}
        pose.brake=i===0||i===3?h.brake.stop:0
        views.push({name:'phase-'+(i+1),...overview,pose})
      }
    }
    for (const detail of ['medium','low']) views.push({name:detail,...overview,detail})
    return {recipe,views}
  } finally { m.dispose() }
}

async function capture() {
  const {chromium}=await import('playwright')
  const {url,close}=await serve()
  let browser
  try {
    browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--disable-software-rasterizer']})
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
    await page.goto(url+'?plate&kind=fallenCapital')
    await page.waitForFunction(()=>window.viewer?.frames>0,null,{timeout:45000})
    const driver=await page.evaluate(()=>{
      const gl=window.viewer.stage.renderer.getContext(), info=gl.getExtension('WEBGL_debug_renderer_info')
      return info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
    })
    if (!driver||/swiftshader|llvmpipe|softpipe|software|basic render|warp\b|lavapipe/i.test(driver))
      throw new Error('Hardware acceleration could not be confirmed. Chrome reported '+driver)
    console.log(driver)
    await mkdir(output,{recursive:true})
    const manifest=[]
    for(const subject of subjects) {
      const [kind,preset]=subject, {recipe,views}=inspectionViews(subject)
      for(const shot of views) {
        const file=[kind,preset,shot.name].filter(Boolean).join('-')+'.png'
        const image=await page.evaluate(async ({recipe,shot,width,height})=>{
          const viewer=window.viewer
          if(shot.name==='overview'||shot.detail) {
            recipe.options.detail=shot.detail??'full'
            viewer.build(recipe,true)
          }
          const {scene,renderer,lot,camera}=viewer.stage, model=viewer.current
          if(model.plan.kind!==recipe.kind || model.plan.detail!==(shot.detail??'full'))
            throw new Error('Unexpected selection for '+recipe.kind)
          const view=camera.clone()
          if(renderer.domElement.width!==width||renderer.domElement.height!==height)
            throw new Error('The studio canvas does not fill the capture viewport.')
          view.position.set(...shot.eye)
          view.lookAt(...shot.look)
          view.fov=shot.fov
          view.updateProjectionMatrix()
          const sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow)
          const lightY=sun?.position.y
          let rig
          try {
            if(shot.pose) {
              const {createMotionRig}=await import('/src/index.js')
              rig=createMotionRig(model)
              rig.set(shot.pose)
              scene.add(rig.group)
              model.group.visible=false
            }
            if(model.plan.lineShaft)lot.water?.setTime((shot.pose?.wheel??0)/30,rig,view,height)
            lot.group.visible=!shot.underside
            if (sun && shot.underside) sun.position.y=2*sun.target.position.y-lightY
            renderer.setClearColor(0xe6e5dc,1)
            renderer.shadowMap.needsUpdate=true
            renderer.render(scene,view)
            if(renderer.getContext().isContextLost())throw new Error('Lost WebGL context')
            return renderer.domElement.toDataURL('image/png').split(',')[1]
          } finally {
            if (rig) {
              rig.group.removeFromParent()
              rig.dispose()
              if(model.plan.lineShaft)lot.water?.setTime(0)
              model.group.visible=true
            }
            if (sun) sun.position.y=lightY
            lot.group.visible=true
          }
        },{recipe,shot,width,height})
        if(errors.length)throw new Error(errors.join('\n'))
        await writeFile(output+'/'+file,Buffer.from(image,'base64'))
        manifest.push({file,...shot})
        console.log(file)
      }
    }
    await writeFile(output+'/views.json',JSON.stringify({driver,width,height,views:manifest},null,2)+'\n')
    console.log('Saved',manifest.length,'views to',output)
  } finally {
    close()
    await browser?.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await capture()
