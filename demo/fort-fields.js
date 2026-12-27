import * as THREE from 'three'
import { NOISE, rng } from '../src/castle/textures.js'

// Recut strips of pasture and arable land at different intervals along each lane.
export function fields(gate, span) {
  const group = new THREE.Group(), random = rng(414)
  const origin = gate(gate.length / 2, 0, -span - 46), tangent = gate.tangent()
  const lane = new THREE.Vector4(origin[0], origin[2], tangent[0], tangent[2])
  const material = new THREE.MeshStandardMaterial({ roughness: 1 })
  material.onBeforeCompile = shader => {
    shader.uniforms.lane = { value: lane }
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      ${NOISE}
      uniform vec4 lane;`).replace('#include <color_fragment>', `
      vec2 p=(cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz).xz;
      vec2 v=p-lane.xy;
      float along=dot(v,vec2(lane.w,-lane.z));
      float road=abs(dot(v,lane.zw)+sin(along*.018)*min(max(along,0.)*.095,19.));
      vec2 q=mat2(.96,-.28,.28,.96)*p;
      q+=vec2(42.*sin(q.y*.006)+23.*fb(q*.008),34.*fb(q*.004)+21.*sin(q.x*.008));
      q.y+=q.x*.065;
      float row=floor(q.y/108.), width=42.+128.*h21(vec2(row,3.));
      vec2 st=vec2(q.x/width+row*.43,q.y/108.);
      float crop=h21(floor(st)+.41), broad=fb(q*.032), fine=fb(p*.41);
      float edge=min(abs(fract(st.x+.5)-.5)*width,abs(fract(st.y+.5)-.5)*108.);
      float stripe=sin(q.x*1.83+3.*broad)*(1.-smoothstep(.0,2.,fwidth(q.x)));
      vec3 land=mix(vec3(.095,.144,.045),vec3(.39,.285,.108),smoothstep(.15,.95,crop));
      land*=.5+.72*broad+.29*fine+stripe*.068;
      land=mix(vec3(.045,.072,.022),land,smoothstep(.15,2.4+3.*fine,edge));
      land=mix(land,vec3(.40,.31,.19)*(.65+.64*fine),(1.-smoothstep(1.,2.,edge))*step(.78,crop));
      if(along> -1.)land=mix(vec3(.42,.32,.21)*(.72+.62*fine),land,smoothstep(2.5,4.8,road+fine));
      diffuseColor.rgb=land;`)
  }
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(5100, 5100), material)
  soil.rotation.x = -Math.PI / 2
  soil.position.y = -4.05
  soil.receiveShadow = true
  group.add(soil)
  const hedge = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), 12000)
  const shrub = new THREE.Object3D(), color = new THREE.Color()
  let count = 0
  for (let j = -7; j <= 7; j++) for (let i = -208; i < 208; i++) {
    const u = 4 * i, v = 108 * j - 16 - u * .065 - 21 * Math.sin(u * .008) + Math.sin(i * .063 + j) * 4
    const x = .96 * u - .28 * v, z = .28 * u + .96 * v
    if (Math.hypot(x, z) < 420 || Math.abs((x - lane.x) * lane.z + (z - lane.y) * lane.w) < 28 || random() < .055 || Math.sin(u*.017+j*7) > .67) continue
    const h = random() < .09 ? 2.7 + random() * 3.8 : 1 + random() * 1.8
    shrub.position.set(x, -4 + h * .31, z)
    shrub.scale.set(4.5 + random(), h, 2.1 + h * .52)
    shrub.rotation.y = random() * .55 - .5
    shrub.updateMatrix()
    hedge.setMatrixAt(count, shrub.matrix)
    hedge.setColorAt(count++, color.setHSL(.19 + random() * .064, .38, .16 + random() * .12))
  }
  hedge.count = count
  hedge.castShadow = hedge.receiveShadow = true
  group.add(hedge)
  return group
}
