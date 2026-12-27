import { Stonework, planeMap } from 'konstruktjs/castle'
import { point } from '../src/castle/star-plan.js'

function crossing(s, a, b, c, d) {
  const x = b[0] - a[0], z = b[1] - a[1], u = d[0] - c[0], v = d[1] - c[1]
  const det = x * v - z * u
  if (Math.abs(det) < .001) return
  const t = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / det
  const k = ((c[0] - a[0]) * z - (c[1] - a[1]) * x) / det
  if (t < 0 || t >= 1 || k < 0 || k >= 1) return
  const m = planeMap(a, b), at = t * m.length
  s.box('timber', m, at - 12, at + 12, -.95, -.45, -3.4, 3.4)
  for (const sign of [-1, 1]) {
    const rail = 3.1 * sign
    s.box('timber', m, at - 12, at + 12, .36, .51, rail - .13, rail + .13)
    for (let i = -12; i <= 12; i += 4) s.box('timber', m, at + i - .19, at + i + .19, -4.1, .5, rail - .19, rail + .19)
    const start = point(m, at + sign * 12, 0), end = point(m, at + sign * 32, 0)
    s.box('timber', planeMap(start, end, { slope: -.18 }), 0, 20, -.97, -.45, -3.4, 3.4)
  }
}

// A mill leat carried on low banks to the covered inlet. Stop the visible
// water inside the arch rather than cutting a slot through the covered way.
export function feeder(plan, curve, lanes, group, materials) {
  const s = new Stonework(), m = planeMap(...plan.inlet), u = m.length / 2
  const channel = curve([point(m, u, -5), point(m, u, -41), point(m, u, -72),
    [-455, -105], [-505, -138], [-579, -116], [-690, -194], [-855, -116], [-925, 59], [-1300, 104]])
  const intake = planeMap(point(m, u - 5, -31), point(m, u + 5, -31))
  s.panel('stone', intake, 0, 10, -4, .38, { openings: [
    { u: 5, v: -2.35, w: 6.4, h: 2.26, head: 'segment', rise: 1.28, trim: true, depth: 4 }
  ] })
  s.box('dressed', intake, -.27, 10.27, .33, .63, -.18, 3)
  for (const x of [0, 9.5]) s.box('stone', intake, x, x + .5, -4, .35, -4, 3)
  let prev
  for (let i = 0; i < channel.length; i++) {
    const a = channel[Math.max(0, i - 1)], b = channel[Math.min(i + 1, channel.length - 1)]
    const [nx, , nz] = planeMap(a, b).normal(), [x, z] = channel[i]
    const y = -2 + i * .006, w = Math.min(1.9 + i * .14, 5 + Math.sin(i * .46) * 1.24)
    const row = [[-13, -4.15], [-w - 2, y + .42], [-w, y], [w, y], [w + 2, y + .42], [13, -4.15]]
      .map(([r, h]) => [x + nx * r, h, z + nz * r])
    if (i) {
      for (let j = 0; j < 5; j++) {
        const P = [prev[j], row[j], row[j + 1], prev[j + 1]]
        s.quad(j === 2 ? 'water' : j === 0 || j === 4 ? 'grass' : 'earth', P,
          P.map(([x, , z]) => [x, z]), null, [[0, 1, 0]])
      }
      for (const lane of lanes) for (let k = 1; k < lane.length; k++) crossing(s, lane[k - 1], lane[k], a, channel[i])
    }
    prev = row
  }
  group.add(s.toGroup(materials))
  return channel
}
