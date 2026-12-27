import { feeder } from './fort-stream.js'
import { woodland, village } from './fort-country.js'
import * as THREE from 'three'
import { NOISE, rng } from '../src/castle/textures.js'
import { offset } from 'konstruktjs/castle'

// Cut a furlong out of the land nearer this farm than any of its neighbours.
function holding([x, z], sites) {
  let poly = [[-330, -330], [330, -330], [330, 330], [-330, 330]]
  for (const [u, v] of sites) {
    const dx = u - x, dz = v - z, d = (dx * dx + dz * dz) / 2
    if (!d || d > 380000) continue
    const signed = p => p[0] * dx + p[1] * dz - d, next = []
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], l = signed(a), r = signed(b)
      if (l <= 0) next.push(a)
      if ((l < 0) !== (r < 0)) next.push(a.map((q, k) => q + (b[k] - q) * l / (l - r)))
    }
    poly = next
  }
  return poly
}

function path(ctx, points) {
  ctx.beginPath()
  for (const p of points) ctx.lineTo(...p)
  ctx.closePath()
}

function strips(ctx, random) {
  const sites = [], crops = ['#968547', '#645339', '#928d53', '#79803c', '#c4a456', '#b4905d', '#a59765', '#737c49', '#a57c43']
  for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++)
    sites.push([(i + random() * .94) * 247, (j + random() * .94) * 236])
  for (const c of sites) {
    ctx.save()
    ctx.translate(...c)
    path(ctx, holding(c, sites))
    ctx.clip()
    ctx.rotate(Math.floor(random() * 7) * .49 + random() * .17)
    if (random() < .26) {
      ctx.fillStyle = random() < .5 ? '#87934d' : '#718247'
      ctx.fillRect(-470, -470, 940, 940)
    } else {
      const width = 8 + random() * 13
      let grain = 0
      for (let x = -470; x < 470;) {
        const step = width * (.72 + random() ** 2 * 1.36)
        if (random() > .33) grain = Math.floor(random() * crops.length)
        ctx.fillStyle = crops[grain]
        ctx.fillRect(x, -470, step + .5, 940)
        ctx.fillStyle = '#30371f8a'
        ctx.fillRect(x, -470, .9, 940)
        ctx.fillStyle = '#f9e3a321'
        for (let u = 2; u < step; u += 2.4) ctx.fillRect(x + u, -470, .75, 940)
        x += step
      }
    }
    ctx.lineWidth = 3.4
    ctx.strokeStyle = '#666838'
    ctx.stroke()
    ctx.restore()
  }
}

function curve(points, closed = false) {
  const spline = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed)
  return spline.getPoints(points.length * 12).map(v => [v.x, v.z])
}

function stroke(ctx, points, width, color) {
  ctx.beginPath()
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const p of points) ctx.lineTo(...p)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function roads(ctx, gate, span, plan) {
  const [x, , z] = gate(gate.length / 2, 0, -span - 46)
  const belt = curve(offset(plan.tips, 113).flatMap(([x, z], i, tips) => {
    const [u, v] = tips[(i + 1) % tips.length], bend = i % 2 ? .54 : .51
    return [[x, z], [(x + u) * bend, (z + v) * bend]]
  }), true)
  const junction = (x, z) => belt.reduce((best, q) =>
    Math.hypot(q[0] - x, q[1] - z) < Math.hypot(best[0] - x, best[1] - z) ? q : best)
  const fork = junction(-25, -420)
  const lanes = [belt,
    curve([[x, z + 10], [x, z - 25], fork, [-62, -580], [-41, -710], [-240, -1000], [-490,-1510]]),
    curve([fork, [88, -493], [278, -513], [425, -361], [522, -139], [550, 93], [650, 276], [928, 396], [1430, 548]]),
    curve([[550, 93], [720, 30], [824, -54], [1290, -126], [1540, -511]]),
    curve([fork, [-310, -498], [-522, -380], [-620, -259], [-830, -269], [-1370, -585]]),
    curve([junction(343, 142), [529, 161], [592, 198], [660, 540], [785, 900], [1090, 1490]]),
    curve([junction(-318, 156), [-508, 218], [-648, 357], [-1054, 521]]),
    curve([[-508, 218], [-534, 150], [-536, 62], [-536, -24], [-583, -159], [-620, -259]]),
    curve([[-508, 218], [-424, 495], [-287, 670], [-326, 1150]])]
  for (const [w, color] of [[13, '#83824999'], [7, '#88704f'], [5, '#c3a778'], [1.4, '#a99865']])
    for (const lane of lanes) stroke(ctx, lane, w, color)
  return lanes
}

export function fields(gate, span, plan, materials) {
  const group = new THREE.Group(), random = rng(414)
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true })
  canvas.width = canvas.height = 3072
  ctx.translate(1536, 1536)
  ctx.fillStyle = '#81844c'
  ctx.fillRect(-1536, -1536, 3072, 3072)
  strips(ctx, random)
  const verge = curve(offset(plan.tips, 150), true)
  // The clearing ends along field boundaries with a few grazed headlands.
  path(ctx, verge)
  ctx.fillStyle = '#858e51'
  ctx.fill()
  for (const [i, q] of verge.entries()) {
    const a = verge[(i + 1) % verge.length]
    stroke(ctx, [q, a], 14 + random() * 47, '#83914f7a')
  }
  const edge = offset(plan.counter, 43)
  for (const [w, c] of [[60, '#74794272'], [38, '#74834480'], [19, '#737d4185']])
    stroke(ctx, [...edge, edge[0]], w, c)
  const orchard = village(ctx, group, materials)
  const fork = junction(-25, -420)
  const lanes = roads(ctx, gate, span, plan)
  if (plan.inlet) {
    const channel = feeder(plan, curve, lanes, group, materials)
    stroke(ctx, channel, 42, '#70813d96')
    lanes.push(channel)
  }
  woodland(ctx, lanes, group, orchard)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const material = new THREE.MeshStandardMaterial({ roughness: 1, map })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      ${NOISE}`).replace('#include <map_fragment>', `
      vec2 p=(cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz).xz;
      float broad=fb(p*.019), fine=fb(p*.37);
      vec2 warp=vec2(fb(p*.006),fb(p*.007+47.))-.5;
      vec2 uv=vec2(1.,-1.)*(p+warp*9.+(fine-.5)*1.3)/3072.+.5;
      vec3 land=texture2D(map,uv).rgb;
      diffuseColor.rgb=land*(.46+.64*broad+.41*fine+.21*vn(p*.14));`)
  }
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(5100, 5100), material)
  soil.rotation.x = -Math.PI / 2
  soil.position.y = -4.05
  soil.receiveShadow = true
  group.add(soil)
  return group
}
