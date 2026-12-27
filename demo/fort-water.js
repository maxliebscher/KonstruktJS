import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { NOISE } from '../src/castle/textures.js'

// A distance band baked from the actual shorelines. White is deep water.
function bathymetry({ trace, counter, islands }) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 1024, 1024)
  ctx.translate(512, 512)
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (const q of [trace, counter, ...islands]) {
    ctx.moveTo(...q[0])
    for (const p of q.slice(1)) ctx.lineTo(...p)
    ctx.closePath()
  }
  ctx.strokeStyle = '#000'
  ctx.globalAlpha = .15
  for (let d = 14; d > 0; d--) {
    ctx.lineWidth = d
    ctx.stroke()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.flipY = false
  return map
}

export function moat(group, plan) {
  const mesh = group.getObjectByName('water')
  if (!mesh) return
  group.remove(mesh)
  const geometry = mesh.geometry.translate(0, 2, 0).rotateX(Math.PI / 2)
  const shader = {
    uniforms: { ...Reflector.ReflectorShader.uniforms, depthBand: { value: null } },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 projected;
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        projected=textureMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      ${NOISE}
      varying vec4 projected;
      varying vec3 world;
      uniform sampler2D tDiffuse,depthBand;
      void main(){
        vec2 p=world.xz;
        vec3 eye=normalize(cameraPosition-world);
        float dist=length(cameraPosition-world);
        vec2 q=mat2(.91,.42,-.42,.91)*p;
        q.y+=fb(q*.54)*.35;
        float large=fb(q*vec2(.34,1.9));
        float waves=fb(q*vec2(1.7,8.)+large*.56);
        vec2 slope=vec2(large-.5,waves-.5);
        float deep=texture2D(depthBand,p/1024.+.5).r;
        vec3 body=mix(vec3(.115,.131,.062),vec3(.017,.077,.081),deep);
        body*=.65+.65*fb(p*.16)+.25*large;
        float f=.065+.64*pow(1.-clamp(eye.y+.16*slope.y,0.,1.),3.);
        vec2 uv=projected.xy/projected.w+slope*vec2(.012,.036)*min(1.,26./dist)*deep;
        vec3 mirror=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
        mirror=min(mirror,vec3(.56,.64,.68));
        vec3 col=mix(body,mirror*vec3(.88,.96,1.),f);
        col+=vec3(.75,.79,.69)*smoothstep(.76,.97,waves)*min(1.,20./dist);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }
  const water = new Reflector(geometry, { shader, textureWidth: 768, textureHeight: 512, clipBias: .0001 })
  water.material.uniforms.depthBand.value = bathymetry(plan)
  water.rotation.x = -Math.PI / 2
  water.position.y = -2
  group.add(water)
  return () => {
    water.material.uniforms.depthBand.value.dispose()
    water.dispose()
  }
}
