import * as THREE from 'three'
import { NOISE } from '../src/castle/textures.js'

export function daylight(scene) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2900, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
      }`,
    fragmentShader: `
      ${NOISE}
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float h=max(.0,d.y), sun=max(0.,dot(d,normalize(vec3(-700.,247.,-120.))));
        vec3 col=mix(vec3(.84,.80,.69),vec3(.11,.34,.62),1.-exp(-h*4.4));
        vec2 p=d.xz/(h+.09)*1.6;
        float cloud=fb(p+fb(p*.78)*1.9)+fb(p*3.1)*.21+fb(p*11.)*.075;
        col=mix(col,mix(vec3(.61,.65,.71),vec3(1.,.96,.84),smoothstep(.59,.82,cloud)),
          smoothstep(.57,.74,cloud)*smoothstep(.0,.11,h));
        col+=vec3(1.,.8,.47)*(.34*pow(sun,12.)+3.*pow(sun,550.));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.frustumCulled = false
  sky.renderOrder = 20
  const sun = new THREE.DirectionalLight(0xffe6c6, 4.9)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = .045
  sun.shadow.radius = 2.4
  scene.add(sky, sun.target, sun, new THREE.HemisphereLight(0xc8e1ff, 0xb99d86, 1.12))
  return { sun, sky }
}

// Sample the depth buffer in opposing pairs. A plane contributes no occlusion
// because the nearer and farther samples cancel along its slope.
export function contactPass(renderer, scene, camera) {
  const buffer = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1)
  })
  const uniforms = {
    ray: { value: new THREE.Matrix4() },
    image: { value: buffer.texture }, depthMap: { value: buffer.depthTexture },
    screen: { value: new THREE.Vector2() }, clip: { value: new THREE.Vector2() }
  }
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      ${NOISE}
      uniform mat4 ray;
      uniform sampler2D image, depthMap;
      uniform vec2 screen, clip;
      varying vec2 v;
      float z(vec2 p){return clip.x*clip.y/mix(clip.y,clip.x,texture2D(depthMap,p).r);}
      float horizon(vec2 p,float d,float r){
        float delta=d-z(p);
        return clamp(delta/r,-1.,1.)*(1.-smoothstep(2.*r,10.*r,abs(delta)));
      }
      void main(){
        float d=z(v), occ=0.;
        vec2 dir=vec2(.812,.584);
        for(int i=0;i<10;i++){
          float r=(1.+float(i)*.83)*clamp(35./d,.8,2.);
          vec2 off=dir*r/screen;
          float span=r*d/screen.y;
          occ+=max(0.,horizon(v+off,d,span)+horizon(v-off,d,span)-.1);
          dir=mat2(.362,.932,-.932,.362)*dir;
        }
        vec3 col=texture2D(image,v).rgb*exp(-occ*.13);
        if(clip.x>1.){
          vec3 pos=(ray*vec4(v*2.-1.,0.,1.)).xyz*d;
          float cloud=fb(pos.xz*.0033+2.7)+.21*fb(pos.xz*.009);
          float shadow=smoothstep(.57,.84,cloud);
          col*=mix(vec3(1.11,1.05,.99),vec3(.39,.48,.62),shadow);
          col=mix(col,vec3(.59,.68,.77),.32*smoothstep(860.,1940.,d));
          col=mix(col,vec3(.61,.72,.76),smoothstep(1570.,2320.,d));
        }
        col=col*(1.+col*.14)/(1.+col*.36);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  quad.frustumCulled = false
  const screenCamera = new THREE.Camera()
  return (width, height) => {
    camera.updateMatrixWorld()
    uniforms.ray.value.copy(camera.matrixWorld).setPosition(0, 0, 0).multiply(camera.projectionMatrixInverse)
    uniforms.screen.value.set(width, height)
    uniforms.clip.value.set(camera.near, camera.far)
    buffer.setSize(width, height)
    renderer.setRenderTarget(buffer)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(quad, screenCamera)
  }
}
