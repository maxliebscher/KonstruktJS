import { Color, Matrix4, Vector3 } from 'three/webgpu'
import * as F from 'konstruktjs/facade'
import { roofPalettes } from 'konstruktjs/roof'

const pitch = -.93, run = 4.7
export const roofFrame = (start, top, cornice) =>
  new Matrix4().makeRotationX(pitch).setPosition(start, top + .037, cornice + .019)

// Fold the apron over the slates below. The head and the two side returns
// tuck underneath the tiles. The narrow upstand laps the metal kerb.
function rooflight(m, f, o) {
  const rim = (w, foot, head) => F.openingOutline({ ...o, y: o.y - foot, w: o.w + w * 2, h: o.h + foot + head })
  m.face(f, rim(.29, .26, .32), 'lead', { d: .0018, holes: [rim(0, 0, 0)] })
  m.strip(f, rim(.093, .093, .093), [[-.077, .023], [-.017, .032], [0, .068], [.012, .069]], 'lead', { closed: true })
  const a = o.s - o.w / 2, b = o.s + o.w / 2
  m.slab(f, [[a - .21, o.y - .26], [b + .21, o.y - .26], [b + .165, o.y - .11], [a - .165, o.y - .11]],
    .023, .031, 'lead')
  m.box(f, a - .21, b + .21, o.y - .263, o.y - .249, .017, .036, 'lead')
  for (const x of [a - .147, b + .147])
    m.box(f, x - .007, x + .007, o.y - .2, o.y + o.h + .165, .023, .046, 'lead')
  F.surround(m, f, o, { zone: 'metal', width: .092, depth: .088, sill: true })
  F.windowLights(m, f, o, { d: -.15, bars: 0 })
}

function rainGoods(m, f, top, h, lip, s) {
  const edge = lip + .027, span = f.length
  // Half-round trough with a rolled edge. Return the downpipe to the
  // wall below the cornice and kick out over the paving at its foot.
  const bowl = Array.from({ length: 11 }, (_, i) => {
    const a = i * Math.PI / 10
    return [.082 * (1 - Math.cos(a)), -.082 * Math.sin(a)]
  })
  m.run([[f.x, edge], [f.x + span, edge]], [...bowl, [.173, -.004], [.173, .012], [.155, .012]],
    'lead', { y: top })
  for (let x = .18; x < span; x += .89) m.box(f, x, x + .029, top - .095, top - .066, lip - .048, edge + .115, 'metal')
  const reach = edge + .076, back = .226
  const path = [[.087, .365], [.218, back], [top - .79, back], [top - .716, back + .035],
    [top - .52, reach - .045], [top - .45, reach], [top - .072, reach]]
  const section = Array.from({ length: 12 }, (_, i) => {
    const a = Math.PI * i / 6
    return path.map(([y, z]) => f.at(s + Math.sin(a) * .052, y, z + Math.cos(a) * .052))
  })
  m.loft(section, 'lead', { wrap: true, crease: 42 })
  m.lathe(f.at(s, top - .26, reach).toArray(), [[.055, 0], [.083, .064], [.083, .161], [.103, .188]], 'lead', { sides: 12 })
  for (const y of [.36, h - .38, 2 * h - .38, top - .97]) {
    m.box(f, s - .023, s + .023, y, y + .048, .014, back, 'metal')
    m.lathe(f.at(s, y, back).toArray(), [[.052, -.008], [.062, 0], [.062, .049], [.052, .057]], 'metal', { sides: 10 })
  }
}

function stack(m, f, i, top) {
  const p = f.at(i % 2 ? 7.4 : 1, top + .8, -2.35)
  F.chimney(m, p, { height: 3.7, width: .63, depth: .47, panels: false })
  for (const dx of i === 0 ? [0] : [-.168, .168]) {
    const h = (i === 0 ? .43 : .355) + (dx > 0 ? .035 : 0)
    m.lathe([p.x + dx, p.y + 3.697, p.z], [[.146, 0], [.146, .055], [.12, .077],
      [.099, h - .069], [.122, h - .061], [.122, h], [.082, h], [.077, .016]], 'clay', { sides: 12 })
  }
}

// Resize just the last slate from its outer edge on alternate courses so
// the flashing meets a straight cut instead of a row of projecting teeth.
function fitReturns(tiles, placement, lights) {
  const toRoof = placement.clone().invert(), p = new Vector3()
  for (const { zone, matrices } of tiles.instances.values()) if (zone === 'slate') {
    for (const matrix of matrices) {
      p.setFromMatrixPosition(matrix).applyMatrix4(toRoof)
      for (const o of lights) {
        const dx = p.x - o.s
        if (p.y < o.y - .4 || p.y > o.y + o.h || Math.abs(dx) > o.w / 2 + .49) continue
        const trim = o.w / 2 + .133 - (Math.abs(dx) - .198)
        matrix.elements[12] += Math.sign(dx) * trim / 2
        matrix.scale(new Vector3(1 - trim / .396, 1, 1))
      }
    }
  }
}

export function slateCover(tiles, materials) {
  const r = F.noiseField(908), grey = new Color(0x65696b)
  for (const { zone, matrices, colours } of tiles.instances.values()) if (zone === 'slate') {
    for (const tone of colours) tone.lerp(grey, .46)
    for (const { elements: e } of matrices) {
      // Slip and skew the toes a few millimetres along the pitch. Keep
      // the cut edges at the flashings and the party walls in place.
      const slip = (r(e[12] * .13, e[14] * .38, 29, 19) - .5) * .026
      const skew = (r(e[12] * .46, e[14] * .23, 19, 17) - .5) * .049
      e[1] += Math.cos(pitch) * skew * e[0]
      e[2] += Math.sin(pitch) * skew * e[0]
      e[13] += Math.cos(pitch) * slip
      e[14] += Math.sin(pitch) * slip
    }
  }
  return tiles.toGroup({ slate: materials.slate, tile: materials.slate, mortar: materials.roofBed })
}

export function cover(m, tiles, f, i, h, cornice) {
  const span = f.length, top = 3 * h
  const placement = roofFrame(f.x, top, cornice)
  const at = (x, y) => new Vector3(x, y, 0).applyMatrix4(placement).toArray()
  const lights = i === 4 ? [2.6, 5.8].map((s, j) => ({ s, y: 1.5, w: 1.92, h: 1.24, roomId: 67 + j, roomKind: 'workshop' })) : []
  m.repeat('roof-' + i, q => {
    const g = new F.Frame([0, 0], [span, 0])
    q.face(g, [[0, 0], [span, 0], [span, run], [0, run]], 'roofBed', { holes: lights.map(F.openingOutline), reveal: .23 })
    for (const o of lights) rooflight(q, g, o)
  }, placement)
  // TileRoof places each foot 35 mm below its course line. Allow for the
  // whole 400 mm head and the staggered half slates when cutting the bed.
  tiles.plane([at(0, 0), at(span, 0), at(span, run), at(0, run)], {
    kind: 'square', bed: null, cut: true, sag: .0016, seed: 163 + i * 7,
    skip: (x, y) => lights.some(o => Math.abs(x - o.s) < o.w / 2 + .204 &&
      y - .038 < o.y + o.h && y + .368 > o.y)
  })
  if (lights.length) fitReturns(tiles, placement, lights)
  tiles.ridge(at(0, run), at(span, run), { palette: roofPalettes.slate, tone: 0x867b70, seed: 197 + i, lift: .012 })
  m.box(f, 0, span, top - .025, top + .039, -.01, cornice + .019, 'roofBed')
  rainGoods(m, f, top, h, cornice, span - (i === 2 ? .46 : .24))
  if (i !== 5) stack(m, f, i, top)
  const [, peak, rear] = at(0, run), contact = top + .037 + (cornice + .019) / -Math.tan(pitch)
  for (const x of [0, span]) {
    const gable = [f.at(x, 0, 0), f.at(x, 0, rear), f.at(x, peak, rear), f.at(x, contact, 0)]
    m.polygon(x ? gable : gable.reverse(), i === 1 || i === 4 ? 'brick' : 'lime')
    // Close the wedge over the projecting cornice. It is visible from
    // below wherever the next house steps down.
    const cheek = [f.at(x, top + .037, cornice + .019), f.at(x, top + .037, 0), f.at(x, contact, 0)]
    m.polygon(x ? cheek : cheek.reverse(), 'roofBed')
  }
}
