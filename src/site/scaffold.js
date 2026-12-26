import { Vector3 } from 'three'
import { counts, measures } from '../limits.js'

/** The foot is the midpoint between the stiles. Heading zero climbs along +X. */
export function timberLadder(s, { x = 0, y = 0, z = 0, heading = 0, height = 2.2, run = height * 0.3, rungs = 'round', detail = 'full', age = 0.5 } = {}) {
  measures({ x, y, z, heading })
  measures({ height }, 0.6, 12)
  measures({ run }, height * 0.25, height * 0.5)
  measures({ age }, 0, 1)
  if (!['round', 'split'].includes(rungs)) throw new RangeError('Choose round or split rungs.')
  const c = Math.cos(heading), d = Math.sin(heading), low = detail === 'low'
  const point = (h, offset = 0) => [x + c * h * run / height - d * offset, y + h, z + d * h * run / height + c * offset]
  const n = Math.round(Math.hypot(run, height) / 0.29), tint = 1.15 - age * 0.45
  for (const e of [-0.21, 0.21]) s.pole('pole', point(0, e), point(height + 0.55, e), 0.039, 0.032, { sides: low ? 4 : 9, tint })
  for (let i = 1; i < n; i++) {
    const h = height * i / n, a = point(h, -0.23), b = point(h, 0.23)
    if (rungs === 'split' || low) s.beam('timber', a, b, 0.045, 0.033, { tint })
    else s.pole('timber', a, b, 0.021, 0.019, { tint })
  }
  return { start: point(0), end: point(height) }
}
