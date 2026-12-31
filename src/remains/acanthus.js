import { CatmullRomCurve3 } from 'three'
import { random, vec, xyz } from '../crossings/geometry.js'
import { triangulate, fracture } from './fracture.js'
import { limestone, mix, pale, samples, shade } from './stone.js'

// Height, distance from the axis of the bell.
const courses = [
  [[-.019,.971],[.273,1.085],[.482,1.201],[.68,1.338],[.797,1.465],[.795,1.594],[.724,1.668],[.607,1.631]],
  [[-.014,.966],[.416,1.022],[.758,1.103],[1.035,1.229],[1.217,1.369],[1.339,1.543],[1.305,1.706],
    [1.208,1.773],[1.092,1.742]]
]
// The surface is carved flat, in rays which leave the midrib and bend
// towards the tip. Between two whole rays lies one lobe: four at the side,
// two on the shoulder of the return and half of the terminal one.
const foot = [.006,.12,.245,.368,.474,.548,.589,.6]
const pitch = [11,17,22,27,33,45,69,90].map(a => a * Math.PI / 180)
const bend = [.6,.68,.7,.62,.46,.26,.08,0]
const reach = [[.232,.305,.375,.42,.47,.5,.518], [.2,.312,.475,.56,.665,.735,.757]]
const throat = [[.122,.15,.175,.19,.235,.295,.335], [.12,.158,.198,.22,.325,.43,.5]]
// Five rounded points to a lobe, measured round its throat.
const points = [[-1.08,.8],[-.54,.9],[0,1],[.53,.91],[1.04,.8]]
const spread = 1.25

const clamp = t => Math.max(0, Math.min(1,t))
const smooth = t => (t = clamp(t), t * t * (3 - 2 * t))
const peak = t => Math.exp(-t * t)
function along(table, q) {
  const i = Math.min(table.length - 2, Math.floor(q)), t = q - i
  const b = table[i], c = table[i+1], a = table[i-1] ?? 2*b - c, d = table[i+2] ?? 2*c - b
  return b + t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*(b - c) + d - a))) / 2
}

export function acanthus(f, order, a, seed, { broken = false, crush = 1 } = {}) {
  const row = order ? 1 : 0, { density } = f, roll = density(2, 1, 0)
  const chance = k => random(seed + k), vary = (k, d) => d * (2 * chance(k) - 1)
  const path = new CatmullRomCurve3(courses[row].map(([y,r], i) => {
    const t = smooth(i * .21)
    return vec(0, y + t * ((order === 2 ? -.054 : 0) + vary(34,.025)), r + t * ((order === 2 ? .073 : 0) + vary(73,.025)))
  }))
  const length = path.getLength(), sin = Math.sin(a), cos = Math.cos(a)
  const twist = vary(111,.15), lean = vary(74,.1)
  const lost = broken || crush < 1

  function ray(q, r) {
    const angle = along(pitch,q) + along(bend,q) * r
    return [r * Math.cos(angle), along(foot,q) * length + r * Math.sin(angle)]
  }
  function locate(x, y) {
    let lo = 0, hi = 7
    for (let i = 0; i < 26; i++) {
      const q = (lo + hi) / 2, h = y - along(foot,q) * length
      if (Math.atan2(h,x) - along(pitch,q) - along(bend,q) * Math.hypot(x,h) > 0) lo = q
      else hi = q
    }
    const q = (lo + hi) / 2
    return { q, r: Math.hypot(x, y - along(foot,q) * length) }
  }

  // The two halves differ like the work of one hand. Weathering has
  // blunted a few points. It takes them back without cutting between them.
  const halves = [1,-1].map(side => samples(7, i => {
    const key = 97 * i + (side < 0 && i < 6 ? 1301 : 0)
    const teeth = points.map(([angle, r], k) => {
      const chipped = i < 6 && k % 4 > 0 && chance(key + 7 * k + 5) < .14
      const full = r * (1 + vary(key + k + 31,.055))
      return { angle: angle + (k === 2 ? 0 : vary(key + k,.05)), r: full * (chipped ? .84 : 1), full, chipped }
    })
    const cuts = samples(6, k => k === 0 ? { angle: -1.4, r: .6 } : k === 5 ? { angle: 1.4, r: .6 } :
      { angle: (teeth[k-1].angle + teeth[k].angle) / 2, r: Math.min(teeth[k-1].full, teeth[k].full) * ((i > 3 ? .71 : .66) + .05 * chance(key + k + 60)) })
    const root = throat[row][i]
    return { teeth, cuts, root, reach: root + (reach[row][i] - root) * (1 + (i < 6 ? vary(key + 80,.075) : 0)), lift: vary(key + 83,.011) }
  }))
  const mouth = i => .975 * throat[row][i-1]
  const phase = (i, q) => i < 6 ? 2 * (q - i) - 1 : q - 7
  const turned = (i, v) => i < 6 ? i + (v + 1) / 2 : 7 + v
  const sway = (i, r) => i < 6 ? .11 * (r - .5) : 0

  function mark(side, i, angle, r) {
    const lobe = halves[side < 0 ? 1 : 0][i], t = angle + sway(i,r)
    const w = r * Math.sin(t) * spread, wide = Math.abs(w)
    // Round the outer points off before they reach the parting.
    const v = Math.sign(w) * (wide < .7 ? wide : .93 - .23 * Math.exp((.7 - wide) / .23))
    const q = turned(i, i === 6 ? Math.min(0,v) : v), d = lobe.root + (lobe.reach - lobe.root) * r * Math.cos(t)
    const [x, y] = ray(q, d)
    return Object.assign([side * x, y], { q, r: d, lobe: i, side })
  }
  function contour(side, i) {
    const { teeth, cuts } = halves[side < 0 ? 1 : 0][i], line = []
    const stations = density([-1,-.8,-.48,-.18,.18,.48,.8], [-1,-.76,-.24,.24,.76], [-1,-.5,.5])
    for (const [k, tooth] of teeth.entries()) for (const t of stations) {
      if (i === 6 && (k > 2 || k === 2 && t >= 0)) break
      const lo = cuts[k], hi = cuts[k+1], angle = t < 0 ? mix(tooth.angle,lo.angle,-t) : mix(tooth.angle,hi.angle,t)
      const base = mix(lo.r, hi.r, (t+1) / 2)
      let bow = (1 - Math.abs(t) ** 1.55) ** .78
      if (tooth.chipped) bow = Math.min(bow, .74 + .07 * t)
      const p = mark(side, i, angle, base + (tooth.r - base) * bow)
      p.chip = tooth.chipped && Math.abs(t) < .8
      line.push(p)
    }
    if (i < 6) {
      line.push(mark(side,i,cuts[5].angle,cuts[5].r))
      const r = mouth(i+1)
      for (const [q, d] of roll ? [[i+1-.035,r+.012],[i+1,r],[i+1+.035,r+.012]] : [[i+1,r]]) {
        const [x, y] = ray(q,d)
        line.push(Object.assign([side * x, y], { q, r: d, lobe: q < i+1 ? i : i+1, side }))
      }
    }
    return line
  }
  const half = side => {
    const line = [[side * (row ? .116 : .118), 0]]
    for (let i = 0; i < 7; i++) line.push(...contour(side,i))
    line.push(mark(side,6,0,halves[0][6].teeth[2].r))
    return line
  }
  const left = half(-1), tip = left.pop()
  tip.side = 1
  let outline = [...half(1).slice(0,-1), tip, ...left.reverse()]

  // The bores lie just inside the forks. Their rounded outer ends
  // leave a bridge of stone below each parting.
  const drills = [], bores = []
  for (const side of [1,-1]) for (let i = 1; i < 6; i++) {
    const size = Math.min(.215 * mouth(i), .056), centre = mouth(i) * .855 - size, n = density(14,8,4)
    const [x, y] = ray(i,centre), [u, v] = ray(i,centre + .01), w = Math.hypot(u-x,v-y)
    const bore = { x, y, side, dx: (u-x)/w, dy: (v-y)/w, size, width: size * (i > 3 ? .44 : .52) * (1 + vary(17*i+side,.12)) }
    bores.push(bore)
    const rim = samples(n, k => {
      const t = -k * 2 * Math.PI / n, c = Math.cos(t), s = Math.sin(t) * (1 + .3 * c) * bore.width / size
      return [side * (x + size * (c * bore.dx - s * bore.dy)), y + size * (c * bore.dy + s * bore.dx)]
    })
    drills.push(side > 0 ? rim : rim.reverse())
  }

  const loss = fracture(seed + 8, [[-.162,.014,.098,.074,.029,-.15], [.052,-.026,.121,.078,.034],
    [.196,.013,.091,.057,.037,-.518]], .012)
  const sever = x => length * (broken ? .75 + vary(68,.02) : crush) + vary(47,.14) * x -
    .026 * Math.tanh(9 * (x + vary(19,.1))) - .8 * loss.loss(x,0)
  if (lost) {
    // Remove everything beyond the break. A severed point may form a
    // separate island on the cut, but never a bridge across a fork.
    const cut = [], gap = p => p[1] - sever(p[0])
    let exit
    const across = (from, to) => {
      const n = Math.ceil(Math.abs(to[0]-from[0]) / density(.019,.045,.1))
      return samples(n+1, i => {
        const x = mix(from[0],to[0],i/n)
        return Object.assign([x, sever(x)], { fresh: true, open: smooth(Math.min(i,n-i) * Math.abs(to[0]-from[0]) / n / .05) })
      })
    }
    const start = outline.findIndex(p => p[1] === 0)
    const loop = [...outline.slice(start), ...outline.slice(0,start)]
    loop.forEach((p, i) => {
      const next = loop[(i+1) % loop.length], u = gap(p), v = gap(next)
      if (u < 0) cut.push(p)
      if (u * v >= 0) return
      const t = u / (u-v), edge = [mix(p[0],next[0],t), mix(p[1],next[1],t)]
      if (u < 0) exit = edge
      else cut.push(...across(exit,edge))
    })
    outline = cut.filter((p, i) => i === 0 || Math.hypot(p[0]-cut[i-1][0],p[1]-cut[i-1][1]) > .003)
    for (let i = drills.length; i--;) if (drills[i].some(p => gap(p) > -.05)) drills.splice(i,1)
  }

  // Sample the midrib, the axes of the veins and the arrises between
  // them. The remaining face can then use much broader triangles.
  const step = density(.066,.12,.25), marks = [], limit = lost ? sever : () => Infinity
  for (let y = .5 * step; y < length; y += density(.047,.09,.19)) for (const x of density([0,.024,.046,.078],[0,.026,.066],[0,.062]))
    for (const side of x ? [1,-1] : [1]) marks.push([side * x, y, density(.026,.034,.07)])
  for (const [s, lobes] of roll ? halves.entries() : []) for (const [i, lobe] of lobes.entries()) {
    const side = s ? -1 : 1, lines = [...lobe.teeth, ...roll > 1 ? lobe.cuts.slice(1,5) : []]
    for (const { angle, r } of lines) if (i < 6 || angle < -.01)
      for (let d = r - density(.13,.25,1); d > .2; d -= density(.16,.27,1)) marks.push([...mark(side,i,angle,d), density(.02,.035,1)])
    if (i < 6) for (const v of density([-.84,-.45,0,.45,.84],[0],[])) for (const d of density([1.02,.86,.7,.54],[.97,.7],[])) {
      const [x, y] = ray(turned(i,v),lobe.root * d)
      marks.push([side * x, y, density(.024,.04,1)])
    }
  }
  const inside = marks.filter(([x,y]) => y < limit(x) - .012 && y > .01)
  const chart = triangulate([outline, ...drills], { field: fracture(seed,[]), step }, inside)

  function form(p, x = p[0], y = p[1]) {
    const side = p.side ?? (x < 0 ? -1 : 1), u = Math.max(0, side * x)
    const { q, r } = locate(u,y), i = Math.min(6, p.lobe ?? Math.floor(q))
    const lobe = halves[side < 0 ? 1 : 0][i], v = phase(i,q), s = y / length
    const A = (r - lobe.root) / (lobe.reach - lobe.root), B = v / spread
    // Turn an edge clear of its neighbour before drawing the two together.
    const free = smooth((r - .97 * lobe.root) / (.42 * (lobe.reach - lobe.root)))
    const opening = smooth((A - .2) / .5)
    const front = Math.hypot(Math.max(0,A), B)
    const angle = Math.atan2(B, (A + .1 + Math.sqrt((A - .1) ** 2 + .01)) / 2) - sway(i,front)
    // A V cut follows each point into the throat. Adjacent cuts meet
    // in a crisp arris at the fork, rather than in a rounded finger.
    let k = 0
    while (k < 4 && angle > lobe.cuts[k+1].angle) k++
    const tooth = lobe.teeth[k].angle, edge = angle < tooth ? lobe.cuts[k].angle : lobe.cuts[k+1].angle
    const gouge = Math.min(1, Math.abs((angle - tooth) / (edge - tooth)))
    const away = Math.max(smooth((u - .045) / .07), smooth(A / .3)), blade = smooth((A + .75) / .9) * away
    const crest = blade * (gouge ** 1.4 - .52) * smooth((front - .16) / .5)
    const web = away * smooth((.44 - A) / .4) * smooth((A + 1.5) / .7), vein = web * peak(v / .24)
    const spine = peak(u / (.041 - .015 * s)), flank = peak((u - .067 + .02 * s) / .022)
    let recess = 0, drain = 0
    for (const b of bores) if (b.side === side) {
      const dx = u - b.x, dy = y - b.y, m = (dx * b.dx + dy * b.dy) / (1.65 * b.size), n = (dy * b.dx - dx * b.dy) / (2 * b.width)
      recess = Math.max(recess, peak(Math.hypot(m,n)))
      const t = clamp(y / b.y), line = b.x * (.58 + .42 * t ** 1.5)
      drain = Math.max(drain, peak((u - line) / .0155) * smooth((b.y - y) / .05) * smooth(t / .2))
    }
    const over = smooth((s - .62) / .16), outer = i < 4 ? row && i < 2 ? .2 : 1 : i < 6 ? .55 : .25
    const curl = outer * (.018 + (row ? .044 : .034) * A) * smooth(A) + lobe.lift * free
    const shingle = (i === 6 ? .02 : i === 5 ? .032 : .043) * v * free
    const cup = -.014 * smooth((u - .04) / .08) * (1 - .5 * over) - .008 * drain - .02 * vein + .009 * web * peak((Math.abs(v) - .52) / .27) - .009 * flank * (1 - .6 * over)
    const bed = cup + curl + shingle, thick = .0235 - .0065 * s - .005 * smooth((A - .35) / .6)
    const taper = i === 6 ? 1 - .5 * smooth(A * 1.05) : 1
    const rib = (.037 - .013 * s) * spine * taper
    const tone = .9 + .115 * spine + (i < 5 ? .19 : .29) * crest - .13 * flank - .22 * drain - .59 * recess - .2 * vein -
      (i < 5 ? .16 : .24) * blade * peak(gouge / .23) * (.4 + .6 * smooth(A + .4))
    // No gouge may cut the edge down to a blade.
    const under = bed - thick + .002 * recess - .006 * crest * over - .012 * spine * over
    const face = bed + thick + rib + (i < 5 ? .0165 : row ? .023 : .018) * crest - .01 * recess
    return { x, y, q, r, i, v, side, free: opening, recess, tone: Math.max(.3,tone),
      front: Math.max(face, under + .018), back: under }
  }
  // Fan the lobes out only after carving their gaps. The upper edge
  // rides forward over the lower edge of the next lobe.
  function place(e, d, tone) {
    const widen = 1 + (e.i === 0 ? e.v < 0 ? 0 : .2 : e.i < 4 ? .3 : e.i < 6 ? .2 : .08) * e.free
    const fan = turned(e.i, e.i === 6 ? Math.min(0,e.v * widen) : e.v * widen)
    const from = ray(e.q,e.r), to = ray(Math.max(0,Math.min(7,fan)),e.r)
    const x = e.x + e.side * (to[0] - from[0]), y = e.y + to[1] - from[1]
    const over = Math.max(0, y - length), t = path.getUtoTmapping(clamp(y / length))
    const p = path.getPoint(t), axis = path.getTangent(t), turn = smooth((y / length - .212) / .671)
    p.addScaledVector(axis,over)
    const r = p.z + axis.y * d - .373 * x * x + twist * x * turn, h = p.y - axis.z * d - .058 * x * x - lean * x * turn
    return shade(f.point(r * sin + x * cos, h, r * cos - x * sin), tone)
  }

  const forms = chart.points.map(p => form(p))
  const leaf = f.add('acanthus', order ? limestone : pale, c => {
    function skin(back) {
      const pos = forms.map((e, i) => {
        const p = place(e, back ? e.back : e.front, back ? .89 * e.tone : e.tone), [x, y] = chart.points[i]
        p.lichen = .9 * e.recess * smooth((Math.sin(x * 41 + y * 27 + seed) + .1) * 1.5)
        p.wash = .8 * e.recess
        return p
      })
      const normals = forms.map(() => vec(0,0,0)), ab = vec(), ac = vec(), normal = vec()
      for (const t of chart.faces) {
        normal.subVectors(pos[t[1]],pos[t[0]]).cross(ac.subVectors(pos[t[2]],pos[t[0]])).normalize()
        if (back) normal.negate()
        for (let k = 0; k < 3; k++) {
          ab.subVectors(pos[t[(k+1)%3]],pos[t[k]]).normalize()
          ac.subVectors(pos[t[(k+2)%3]],pos[t[k]]).normalize()
          normals[t[k]].addScaledVector(normal, Math.acos(Math.max(-1,Math.min(1,ab.dot(ac)))))
        }
      }
      normals.forEach((n, i) => {
        const lift = n.normalize().y, p = pos[i], [x, y] = chart.points[i]
        const patch = Math.sin(19 * x + seed) * Math.sin(13 * y + 5 * x + seed)
        p.tone *= .966 + .07 * lift + .022 * Math.sin(x * 71 + y * 49 + seed)
        // Rain softens the upper faces and leaves a thin grey crust.
        if (lift > .35) p.lichen = Math.max(p.lichen, .42 * smooth((lift - .35) * 2) * smooth((patch - .16) * 2.4))
      })
      c.skin(pos, chart.faces, normals, back)
      return pos
    }
    const front = skin(false), back = skin(true)
    let start = 0
    for (const ring of [outline, ...drills]) {
      const outside = start === 0, n = ring.length
      const p = front.slice(start,start+n), q = back.slice(start,start+n)
      const bands = roll === 2 ? [[],[]] : roll ? [[]] : []
      const torn = outside && lost && roll === 2 ? [[],[],[]] : []
      for (let j = 0; j < n && roll; j++) {
        const [x, y] = ring[j], [u, v] = ring.at(j-1), [s, t] = ring[(j+1) % n]
        const d = Math.hypot(x-u,y-v), e = Math.hypot(s-x,t-y)
        const nx = (y-v)/d + (t-y)/e, ny = (u-x)/d + (x-s)/e
        let bound = (outside ? .0072 : .005) ** 2
        for (let k = 0; k < n; k++) {
          const next = (k+1) % n
          if (k === j || next === j) continue
          const [ax, ay] = ring[k], ex = ring[next][0]-ax, ey = ring[next][1]-ay
          const w = clamp(((x-ax)*ex + (y-ay)*ey) / (ex*ex + ey*ey))
          bound = Math.min(bound, .063 * ((x-ax-w*ex)**2 + (y-ay-w*ey)**2))
        }
        const { fresh, chip } = ring[j], old = crush < 1
        const own = forms[start+j], r = Math.min(.3 * (own.front - own.back), Math.sqrt(bound) * (fresh ? .36 : 1))
        const scale = r / Math.max(.5, Math.hypot(nx,ny)), X = x + scale * nx, Y = y + scale * ny
        const worn = form({ 0: x, 1: y, side: own.side, lobe: own.i }, X, Y)
        const tint = outside ? fresh && old ? .93 : fresh || chip ? 1.2 : 1.07 : .37
        if (roll === 1) { bands[0].push(place(worn, (own.front + own.back) / 2, tint)); continue }
        bands[0].push(place(worn, own.front - r, tint))
        bands[1].push(place(worn, own.back + r, tint * .87))
        if (!outside) bands[0].at(-1).lichen = 1.2 * smooth(Math.sin(27 * X + 84 * Y + seed))
        for (let l = 0; l < torn.length; l++) {
          const t = (l+1) / (torn.length+1)
          const gouge = fresh ? .62 * ring[j].open * (.45 * loss.loss(X,.03 - .06 * t) + .011 * chance(j + 19 * l)) * Math.sin(Math.PI * t) : 0
          const e = gouge ? form({ 0: x, 1: y, side: own.side, lobe: own.i }, X, Y - gouge) : worn
          const d = mix(Math.min(own.front,e.front) - r, Math.max(own.back,e.back) + r, t)
          torn[l].push(place(e, d, fresh ? (old ? .86 : 1.12) + .13 * chance(j + 19 * l) : mix(tint,.87*tint,t)))
        }
      }
      const rows = roll === 2 ? [p,bands[0],...torn,bands[1],q] : [p,...bands,q]
      c.grid(rows, { loop: true, reverse: true, short: true })
      start += n
    }
  }, { row, angle: a, broken: lost, crushed: crush < 1, lobes: 7 })
  if (lost) {
    const e = form([0, sever(0)])
    f.fragment.breaks.push({ id: leaf.id, age: crush < 1 ? 'old' : 'fresh', position: xyz(place(e, e.front, 1)) })
  }
}

// Follow the centre of a leaf until it passes under the soil. Returns
// the length along the carving, or one if the tip remains in the air.
export function burial(f, order, a) {
  const path = new CatmullRomCurve3(courses[order ? 1 : 0].map(([y,r]) => vec(r * Math.sin(a), y, r * Math.cos(a))))
  for (let i = 12; i < 40; i++) {
    const { x, y, z } = path.getPointAt(i / 40), p = f.point(x,y,z)
    if (p.y < f.ground(p.x,p.z)) return i / 40
  }
  return 1
}
