import { MeshStandardMaterial } from 'three'
import { NOISE } from './textures.js'

// Project along the face in metres, independent of the mitres. Each bed
// has its own block length, joint phase and repair colour.
export function revetmentMaterial() {
  const material = new MeshStandardMaterial({ roughness: .88 })
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      attribute vec2 wear;
      varying vec3 course;`).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      course=vec3(uv,wear.x);`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      ${NOISE}
      varying vec3 course;`).replace('#include <color_fragment>', `
      vec2 p=course.xy;
      float bed=floor(p.y*2.), size=.66+.54*h21(vec2(bed,7.));
      vec2 st=vec2(p.x/size+h21(vec2(8.,bed)),p.y*2.);
      vec2 id=floor(st);
      float r=h21(id), mineral=fb(p*3.+r*13.), grain=vn(p*39.);
      float repair=fb(id*.155+13.);
      vec2 seam=abs(fract(st+.5)-.5)*vec2(size,.5);
      float gap=min(seam.x,seam.y)+.018*(mineral-.5);
      float aa=max(.002,.5*fwidth(p.x)+.25*fwidth(p.y));
      float joint=1.-smoothstep(.008-aa,.008+aa,gap);
      float lip=1.-smoothstep(.017-aa,.024+aa,gap);
      vec3 stone=mix(vec3(.29,.206,.139),vec3(.50,.396,.279),r);
      stone=mix(stone,vec3(.29,.258,.21),smoothstep(.57,.68,repair)*.84);
      stone*=.51+.56*mineral+.32*grain;
      stone*=.77+.39*fb(p*.42+17.);
      stone*=1.+.2*lip-.62*joint;
      float trail=fb(p*vec2(1.43,.17)+7.);
      float waterline=course.z-.19*trail-.047*mineral;
      float damp=1.-smoothstep(.02,.42,waterline);
      stone*=1.-.33*exp(-max(course.z,0.)*.83)-.4*smoothstep(.51,.81,trail);
      stone=mix(stone,stone*vec3(.29,.42,.33),damp);
      stone*=1.-.38*exp(-max(0.,5.72-p.y)*1.6)*trail;
      diffuseColor.rgb=stone;`)
  }
  return material
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

export function revetment(s, m, A, B, C, D, foot, full) {
  const [nx, , nz] = m.normal(), [tx, , tz] = m.tangent()
  const at = (a, b, y, proud) => {
    const [x, z] = mix(a, b, (y + 4) / 10)
    return [x + nx * proud, y, z + nz * proud]
  }
  const course = (low, high, p, q) => {
    const P = [at(A, D, low, p), at(B, C, low, p), at(B, C, high, q), at(A, D, high, q)]
    s.quad('scarp', P, P.map(([x, y, z]) => [x * tx + z * tz, y]), P.map(([, y]) => [y - foot, 6 - y]), [m.normal()])
  }
  if (!full) return course(-4, 6, 0, 0)
  for (let y = -4; y < 6; y += .5) {
    course(y, y + .024, 0, .018)
    course(y + .024, y + .476, .018, .018)
    course(y + .476, y + .5, .018, 0)
  }
}
