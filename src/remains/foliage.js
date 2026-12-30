import { CatmullRomCurve3, CubicBezierCurve3, ShapeUtils, Vector2 } from 'three'
import { leafCourses } from '../classical/orders.js'
import { random, tau, vec, xyz } from '../crossings/geometry.js'
import { heart, limestone, mix, pale, samples, shade } from './stone.js'

const polar = (a, r, h) => vec(Math.sin(a) * r, h, Math.cos(a) * r)
const tangent = a => vec(Math.cos(a), 0, -Math.sin(a))
const local = (f, p) => f.point(p.x, p.y, p.z)
const bellHeight = 2.3
const PI = Math.PI
const shape = (t, a, w) => Math.exp(-(((t - a) / w) ** 2))

// Study the two faces of each leaf separately. The front follows the
// side veins up to the fingers. A thinner pitched back returns below
// the curled lip. The carved edge joins the two, including at a snapped tip.
function acanthus(f, order, a, seed) {
  const { density, point } = f, short = !order
  const course = leafCourses[order], spring = .67
  const curl = (short ? .149 : .191) + .008 * random(seed + 83)
  const R = course.at(-1)[0] - curl + .026 * random(seed + 41)
  const H = course.at(-2)[1] * bellHeight
  const base = vec(.932, short ? -.025 : .068, 0)
  const line = new CubicBezierCurve3(base, vec(course[1][0], H * .397, 0),
    vec(R - (short ? .245 : .326), H, 0), vec(R,H,0))
  const hand = (random(seed + 11) - .5) * .067, width = (short ? .419 : .437) * (.97 + .046 * random(seed))
  const row = short ? 0 : 1, n = short ? 4 : 5
  const broken = random(seed + 57) < .184
  const chip = .762 + .09 * random(seed + 88), shear = (random(seed + 13) - .5) * .082
  const subdivisions = density([0,.078,.19,.335,.50,.647,.806,.91], [0,.19,.335,.50,.806], [0,.202,.526])
  const rib = density([0,.082,.135,.209,.312,.408,.507,.577,.678,.776,.88,1],
    [0,.116,.216,.395,.577,.764,1], [0,.146,.395,.575,.764,1])
  const returnRib = broken ? [0,.205,.405,.577,.77,1] :
    density([0,.204,.407,.734,1], [0,.386,.764,1], [0,.403,.751,1])
  const stations = []
  for (let j = 0; j < n; j++) for (const t of subdivisions) {
    const v = t * PI
    const fold = .012 * Math.cos((t - .18) * 6 * PI) - .025 * Math.cos(v) ** 8 + .022 * Math.sin(v)
    stations.push({ s: .737 * (j + t) / n, fold })
  }
  const cap = density(12, 8, 5), round = !broken && f.m.plan.detail !== 'low'
  for (let i = 0; i <= cap; i++) stations.push({ s: .737 + (round ? .25 : .263) * i / cap, fold: 0 })
  const mirror = knots => [...knots.slice(1).reverse().map(v => -v), ...knots]
  const across = mirror(rib), back = mirror(returnRib)
  const tangent = vec(), p = vec()
  function blade({ s, fold }, u, front, lip = false) {
    const d = Math.abs(u), crest = Math.min(1, Math.max(0, (s - .55) / .41))
    const roll = crest * crest * (3 - 2 * crest)
    const v = s * n / .737 % 1
    const notch = .93 - .223 * Math.cos(PI * v) ** 8 + .078 * Math.sin(PI * v) +
      .067 * Math.cos((v - .19) * 6 * PI)
    const tip = Math.min(1, Math.max(0, (s - .531) / .206))
    const edge = 1 + (notch - 1) * d * (1 - tip * tip * (3 - 2 * tip))
    const breadth = width * (.7 + .336 * Math.sin(Math.min(s/.84,1) * PI))
    const x = u * breadth * edge
    // Bend veins in actual transverse distance. Using the index across a
    // notched row here would fold the skin back across adjacent fingers.
    const span = Math.abs(x) / width, finger = Math.min(1,span / .7)
    const cut = broken ? 1 - chip - shear * Math.sign(u) * finger - .013 * Math.sin(7 * finger + a)
      : .073 * finger ** 1.65 + .069 * Math.sin(finger * 2.64 * PI) ** 2 +
        .008 * Math.sin(19 * u + seed) * Math.sin(9 * u + a)
    const tipCut = broken ? roll : Math.max(0, (s - .737) / .263)
    const t = s - .153 * Math.sin(PI * s) * (1 - span ** 1.66) - tipCut * cut
    if (t <= spring) {
      line.getPoint(t/spring, p)
      line.getTangent(t/spring, tangent)
    } else {
      const q = (t-spring)/(1-spring)*2.42
      p.set(R+curl*Math.sin(q), H-curl*(1-Math.cos(q)), 0)
      tangent.set(Math.cos(q), -Math.sin(q), 0)
    }
    const turn = a + hand * t + .004 * Math.sin(4 * t + a)
    const crease = .055 * shape(d, .106, .081) - .024 * shape(d, .223, .065)
    const vein = .019 * shape(d, .42, .103) - .009 * shape(d, .577, .083)
    const brace = Math.min(1, s * 10) * (1 - .67 * roll)
    const flute = .014 * Math.cos(10.55 * PI * d)
    const pleat = .027 * Math.cos(d * 5.26 * PI) + .017 * shape(d, .052, .106) - flute
    const channel = .035 * (1 - .33 * d) + .017 * Math.cos(PI * u)
    const depth = lip ? -.01 : front ? (.057 + crease + vein + fold * Math.sin(d * PI * .72)) * brace + .016 :
      -.019 - (channel + pleat * roll) * (.57 + .43 * roll)
    const radius = p.x + depth * tangent.y
    const r = Math.sqrt(radius * radius - x * x)
    const h = p.y - depth * tangent.x
    const fresh = broken && s > .96
    const tint = lip ? .938 - .093 * d : front ? .66 + brace * .236 + 2.7 * crease + 3.64 * fold + 1.96 * vein - .132 * d :
      .61 + roll * (.18 + 5.9 * pleat)
    return shade(point(r * Math.sin(turn) + x * Math.cos(turn), h, r * Math.cos(turn) - x * Math.sin(turn)),
      fresh ? tint + .21 : tint)
  }
  const meta = { row, angle: a, broken, lobes: n }
  const leaf = f.add('acanthus', short ? pale : limestone, c => {
    const A = stations.map(section => across.map(u => blade(section, u, true)))
    const joint = stations.length - cap - 1
    const B = stations.map((section, i) => (!broken && i >= joint ? across : back)
      .map(u => blade(section, u, false)))
    for (const k of [0, -1])
      c.grid(A.map((l, j) => [l.at(k), B[j].at(k)]), { reverse: k === 0, tone: .74 })
    function end(row, under, k, tint) {
      // Close across matching fingers. A fan would span the notches.
      let i = 0, j = 0
      while (i + 1 < row.length || j + 1 < under.length) {
        const a = row[i], b = under[j]
        const d = (across[i + 1] ?? Infinity) < (back[j + 1] ?? Infinity) ? row[++i] : under[++j]
        c.triangle(a, k ? d : b, k ? b : d, null, tint)
      }
    }
    end(A[0], B[0], false, .717)
    if (broken) {
      c.grid(A)
      c.grid(B, { reverse:true })
      end(A.at(-1), B.at(-1), true, 1.154)
    } else {
      // The visible return carries each vein around the lip. Use fewer
      // columns where it disappears against the bell.
      c.grid(B.slice(0, joint), { reverse:true })
      end(B[joint], B[joint-1], true, 1)
      if (round) {
        const lip = across.map(u => blade({ s:1, fold:0 }, u, true, true))
        const face = A.at(-1), under = B.at(-1)
        for (const k of [0, -1])
          c.triangle(face.at(k), k ? under.at(k) : lip.at(k), k ? lip.at(k) : under.at(k))
        A.push(lip)
      }
      c.grid([...A, ...B.slice(joint).reverse()])
    }
  }, meta)
  if (broken) f.fragment.breaks.push({ id: leaf.id, age: 'fresh',
    position: xyz(blade(stations.at(-1), 0, true)) })
}

// A carved ribbon winds in a plane. Its edge stands proud on both
// faces, leaving a continuous channel from the foot to the eye.
function ribbon(f, role, points, normal, width, thickness, section, color = limestone) {
  const rings = points.map((p, i) => {
    const along = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(0, i - 1)]).normalize()
    const cross = normal.clone().cross(along).normalize()
    const front = along.clone().cross(cross)
    return section.map(([a, b, tone]) => shade(local(f,
      p.clone().addScaledVector(cross, width[i] * a).addScaledVector(front, thickness[i] * b)), tone))
  })
  f.add(role, color, c => {
    c.grid(rings, { loop: true })
    const cap = ShapeUtils.triangulateShape(section.map(([x, y])=>new Vector2(x, y)), [])
    for (const k of [0, -1]) {
      const rim = rings.at(k)
      for (const [i,j,l] of cap) c.triangle(rim[i], rim[k?j:l], rim[k?l:j])
    }
  })
}

function scroll(f, a, side) {
  const corner = !side, { density } = f
  const reach = corner ? .295 : .206, radius = corner ? 1.625 : .298
  const level = corner ? 1.733 : 1.748
  const plane = corner ? tangent(a) : polar(a, 1, 0)
  const at = (x, y, d) => corner ? polar(a, x, y) : polar(a, d, y).addScaledVector(tangent(a), side * x)
  const stem = corner ? [at(1.02, 1.08), at(1.19, 1.51), at(1.288, 1.692)] :
    [at(.44, 1.04, .847), at(.52, 1.44, 1.078), at(.531, 1.63, 1.185)]
  const arc = density(35, 24, 15), turns = 8.51
  const coil = samples(arc + 1, i => {
    const t = i / arc, theta = corner ? 2.674 - t * turns : .236 + t * turns
    const r = reach * (1 - .871 * t)
    return at(radius + Math.cos(theta) * r, level + r * Math.sin(theta), 1.229)
  })
  const foot = new CatmullRomCurve3([...stem, coil[0]]).getPoints(density(9, 6, 3)).slice(0, -1)
  const points = [...foot, ...coil], factor = corner ? 1 : .686
  const w = points.map((_, i) => factor * (i < foot.length ? mix(.12, .09, i / foot.length) :
    mix(.089, .031, (i - foot.length) / arc)))
  const depth = points.map((_, i) => (corner ? .172 : .11) * (1 - .26 * i / points.length))
  const section = density([[.776,0,.54],[1,.49,1.03],[.957,.878,.96],[.787,1,1.18],[.556,.921,.96],
    [.463,.616,.53],[0,.59,.56],[-.474,.631,.53],[-.646,.966,1.02],[-.887,.965,1.1],[-1,.61,.931]],
    [[.824,0,.67],[1,.71,.99],[.807,1,1.12],[0,.628,.52],[-.742,.978,1.07],[-1,.58,.86]],
    [[.935,0,.78],[.747,1,1.06],[0,.752,.62],[-.73,1,.94]])
  const profile = [...section, ...section.map(([x, y, t]) => [-x, -y, t])]
  ribbon(f, corner ? 'corner-volute' : 'helix', points, plane, w, depth, profile, pale)
}

function stalk(f, a, side) {
  const T = tangent(a), P = (x, y, d) => polar(a, d, y).addScaledVector(T, side * x)
  const pts = [P(.416,.72,.865), P(.493,1.02,.985), P(.587,1.26,1.063), P(.624,1.392,1.092)]
  const w = [.077,.091,.119,.137]
  const stem = new CatmullRomCurve3(pts), tiers = [.04,.21,.56,.816,.865,.909,.98,1]
  const n = f.density(24,16,8)
  const faceted = samples(n, i => {
    const a = i * tau / n, r = i % 2 ? .871 : 1
    return [r * Math.cos(a), r * Math.sin(a), i % 2 ? .76 : 1.02]
  })
  const radii = tiers.map((t, i) => mix(w[0], w[3], t) * [1,1,1,.988,1.14,1.18,1.16,.94][i])
  ribbon(f, 'cauliculus', tiers.map(t => stem.getPoint(t)), T, radii, radii, faceted)
  for (const [j, end] of [P(.474,1.604,1.176), P(.928,1.556,1.055)].entries()) {
    const line = new CubicBezierCurve3(pts[2], P(j ? .667 : .613,1.431,1.123),
      P(j ? .83 : .548,1.543,1.159), end)
    const guide = line.getPoints(f.density(10,6,4))
    const breadth = guide.map((_, i) => {
      const s = i / (guide.length - 1)
      return .081 - .061 * s + .051 * Math.sin(PI * s)
    })
    const profile = f.density(12,8,5)
    ribbon(f, 'calyx', guide, polar(a, 1, 0), breadth, breadth.map(w => w * .5),
      samples(profile, i => {
        const t = i * tau / profile
        return [Math.cos(t), Math.sin(t) * (i % 2 ? 1.142 : .86), i % 2 ? 1.02 : .68]
      }), heart)
  }
}

// A lobed boss grows out of the abacus at the head of the central
// stalk. Deep channels divide the petals around a turned button.
function flower(f, a) {
  const T = tangent(a), count = f.density(72, 40, 24)
  const at = (x, h, r) => local(f, polar(a, r, 2.101 + h).addScaledVector(T, x))
  const stalk = [[1.474,1.024],[1.592,1.128],[1.813,1.151],[1.92,1.245],[2.011,1.367]]
  const stem = stalk.map(([y, r]) => polar(a, r, y)), width = [.059,.045,.032,.049,.083]
  ribbon(f, 'flower-stem', stem, T, width, width,
    samples(f.density(12, 8, 5), (i) => {
      const t = i * tau / f.density(12, 8, 5)
      return [Math.cos(t), Math.sin(t), i % 2 ? .924 : .717]
    }))
  f.add('abacus-flower', pale, c => {
    const sections = [[.128,1.207,0,.68],[.147,1.333,.36,.71],[.186,1.384,1,.97],
      [.179,1.411,1,1.07],[.122,1.448,.776,.871],[.075,1.423,.49,.678],[.059,1.442,0,.776],
      [.064,1.479,0,1.031],[.043,1.504,0,1.127],[.024,1.491,0,.826],[0,1.495,0,.821]]
    const grid = sections.filter((_, i) => f.m.plan.detail !== 'low' || ![1,4,6,9].includes(i))
    c.grid(grid.map(([r, z, k, tone]) => samples(count, i => {
      const q = tau * i / count, t = q + .443 * r, lobe = Math.cos(8 * t) * .5 + .5
      const d = r * (1 - k * .36 * (1 - lobe ** .42))
      const face = z + k * (.047 * lobe ** .57 - .044 * lobe ** 7)
      return shade(at(d * Math.cos(q), d * Math.sin(q), face), tone * (1 - .48 * k * (1 - lobe)))
    })), { loop: true })
  })
}

export function foliage(f) {
  for (let k = 0; k < 8; k++) {
    acanthus(f, 0, (k + .5) * PI / 4, f.seed + k * 311)
    acanthus(f, 1 + k % 2, k * PI / 4, f.seed + 199 + k * 919)
  }
  for (let k = 0; k < 4; k++) {
    const a = k * PI / 2
    scroll(f, a + PI / 4, 0)
    for (const side of [-1, 1]) {
      scroll(f, a, side)
      stalk(f, a, side)
    }
    flower(f, a)
  }
}
