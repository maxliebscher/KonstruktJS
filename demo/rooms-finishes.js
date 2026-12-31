// The same finishes run on both WebGPURenderer backends. All distances in
// the bond, wear and runoff fields are metres on the finished construction.
import {
  DataTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, MeshStandardMaterial,
  MeshStandardNodeMaterial, RedFormat, RepeatWrapping, TSL
} from 'three/webgpu'
import { createFacadeFinishes, noiseField, tileMaps } from 'konstruktjs/facade'
import { ageSize, grainSize, makeCoat } from './rooms-plaster.js'

const { color, fwidth, hash, max, min, mix, normalMap, normalLocal, positionGeometry, positionLocal, positionWorld,
  smoothstep, step, texture, uv, vec2, vec3 } = TSL

function field(name, { data, size }, height = size) {
  const t = new DataTexture(data, size, height, size === height ? undefined : RedFormat)
  t.name = name
  if (size === height) t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter
  t.minFilter = LinearMipmapLinearFilter
  t.anisotropy = 4
  t.generateMipmaps = t.needsUpdate = true
  return t
}

// Imprint the actual sill positions into one narrow mask. No decal geometry
// or fragment loop over windows. The longer runs start under the two ends.
function runoff(windows) {
  const size = 2048, height = 448, data = new Uint8Array(size * height)
  const scale = size / 52
  for (const o of windows) {
    const half = o.w / 2 + .21, top = o.y - .16
    for (let j = Math.max(0, Math.floor((top - 1.94) * scale)); j <= (top + o.h + .33) * scale; j++) {
      const drop = top - (j + .5) / scale
      const bend = .012 * Math.sin(drop * 8 + o.roomId) + .008 * Math.cos(drop * 17)
      const reach = 1.48 + .42 * Math.sin(o.roomId)
      for (let i = Math.floor((o.x + 30 - half - .18) * scale); i <= (o.x + 30 + half + .18) * scale; i++) {
        const x = (i + .5) / scale - 30 - o.x
        const edge = Math.abs(x) - half
        let strength
        if (drop >= 0) {
          const streak = edge + .032 + bend
          const length = x > 0 ? reach : 2.92 - reach
          const run = Math.max(0, 1 - drop / length)
          const line = Math.exp(-((streak / .024) ** 2)) + .4 * Math.exp(-(((streak + .073) / .017) ** 2))
          strength = .31 * Math.exp(-drop * 8 - Math.max(0, edge) * 29) +
            run * (.38 * line + .23 * Math.exp(-Math.abs(streak) * 11))
        } else {
          // A sheltered seam along the jamb, fading into the wall.
          strength = .24 * Math.exp(-Math.abs(edge + .057) * 32) * Math.min(1, (drop + o.h + .33) * 4)
        }
        const k = j * size + i
        data[k] = Math.max(data[k], Math.round(255 * strength))
      }
    }
  }
  return field('Drips and shelter at the sills', { size, data }, height)
}

function oak() {
  const n = noiseField(332), m = noiseField(17)
  // U runs along each separate member. The pores bend round knots with
  // the growth rings and both also cut into the normal and roughness maps.
  return tileMaps(256, 1.38, .48, (u, v) => {
    const d = Math.hypot((u - .61) * 5, (v - .32) * 9)
    const ring = v + .026 * (n(u, v, 3, 5) - .5) + .046 * Math.exp(-d * d * 1.8)
    const long = n(u, ring, 5, 65), pore = m(u, ring, 37, 127)
    const line = Math.max(0, Math.sin(2 * Math.PI * (ring * 33 + .47 * long))) ** 5
    const fleck = m(u, v, 89, 113) - .5
    const hollow = Math.exp(-d * d * 19)
    const light = .81 + .26 * long + .14 * pore + .105 * fleck - .18 * line - .42 * hollow
    return [144 * light, 102 * light, 67 * light, .00035 * (pore - line) - .0006 * hollow, .68 + .15 * pore]
  })
}

function renderCoat(grain, age, stains) {
  const m = new MeshStandardNodeMaterial({ vertexColors: true })
  const pos = positionLocal.xy, st = uv()
  const trowel = texture(grain, st.div(1.32)), sand = texture(grain, st.mul(2.27))
  const weather = texture(age, st.div(3.43).add(trowel.b.mul(.008)))
  const below = texture(stains, pos.add(vec2(30, 0)).div(vec2(52, 52 * stains.image.height / stains.image.width))).r
  const foot = smoothstep(.18, 1.22, pos.y.add(weather.a.mul(.41))).oneMinus()
  const dirt = below.mul(weather.a.mul(.71).add(.64)).add(foot.mul(.38)).clamp(0, .73)
  const fissure = smoothstep(.11, .326, weather.r).oneMinus().mul(smoothstep(.22, .58, weather.g))
  const tint = trowel.a.sub(.5).mul(.53).add(sand.a.sub(.5).mul(.7)).add(weather.a.sub(.5).mul(.062))
  const chalk = tint.add(.924).sub(fissure.mul(.233))
  m.colorNode = vec3(chalk).mul(mix(vec3(1), vec3(.38, .319, .235), dirt))
  const slope = trowel.rg.sub(.5).mul(.49).add(sand.rg.sub(.5).mul(.36))
  const wave = vec2(weather.b, trowel.b).sub(.5).mul(.052)
  m.normalNode = normalMap(vec3(slope.add(wave).add(.5), 1))
  m.roughnessNode = trowel.a.mul(.16).add(.826).sub(dirt.mul(.09))
  return m
}

// Expand the GroundsJS courses once. RGB is linear quarry colour. Alpha
// counts cells to the nearer end, signed so a fragment can recover its
// exact distance within the cell. The 96 KiB lookup needs no mip chain.
function settPlan() {
  const data = new Uint8Array(1024 * 24 * 4)
  const map = new DataTexture(data, 1024, 24)
  map.name = 'Sett courses'
  map.wrapS = map.wrapT = RepeatWrapping
  function setCourses(rows) {
    rows.forEach((row, j) => {
      let start = 0
      for (let k = 0; k < row.length; k += 2) {
        const end = row[k], rgb = row[k + 1]
        for (let i = start; i < end; i++) {
          const at = (1024 * j + i) * 4
          data[at] = rgb >> 16
          data[at + 1] = rgb >> 8
          data[at + 2] = rgb
          data[at + 3] = 128 + (i - start < end - i ? i - start : i - end)
        }
        start = end
      }
    })
    map.needsUpdate = true
  }
  return { map, setCourses }
}

// Staggered setts and fired bricks use the same metre-space joints.
// Perturb the continuous coordinates before choosing a cell so that the
// neighbours always meet. Filter the bevel and then the whole course.
function bond(grain, courses, lane = false, age) {
  const road = !!courses
  const m = new MeshStandardNodeMaterial({ vertexColors: !road || lane })
  const p = road ? positionLocal.xz : uv()
  const unit = road ? lane ? vec2(.2, .15) : vec2(.284, .213) : vec2(.255, .084)
  const grit = texture(grain, p.mul(1.23))
  const st = p.div(unit)
  const v = st.y.add(st.y.mul(.843).sin().mul(.07)).add(grit.b.sub(.5).mul(road ? .135 : .065))
  const row = v.floor()
  let metric, local, d, base, variation
  if (road) {
    // Shift each course independently so adjacent runs rarely line up
    // again, including where the camera can see right across the square.
    const x = st.x.add(row.mul(7.21).sin().mul(25)).add(grit.b.sub(.5).mul(.069)).mul(16)
    const sett = texture(courses, vec2(x, row.add(.5)).div(vec2(1024, 24)))
    const dx = sett.a.mul(255).sub(128).add(x.fract()).mul(unit.x.div(16))
    metric = unit
    local = vec2(dx.negate(), v.fract().sub(.5))
    d = vec2(dx.abs(), local.y.abs().oneMinus().sub(.5).mul(unit.y))
    base = sett.rgb.mul(1.23)
    variation = sett.r.mul(1.96)
  } else {
    const odd = row.mul(.5).fract(), repeat = odd.mul(2).add(1)
    const x = st.x.mul(repeat).add(odd).add(row.mul(7.21).sin().mul(.08))
    const u = x.add(x.mul(1.91).add(row).sin().mul(.061)).add(grit.b.sub(.5).mul(.049))
    const pair = vec2(u, v), cell = pair.floor()
    const key = cell.y.add(2048).mul(4099).add(cell.x).add(2048).toUint()
    base = mix(color(0x684338), color(0x9b6555), hash(key))
    variation = hash(key.add(3301))
    metric = unit.div(vec2(repeat, 1))
    local = pair.fract().sub(.5)
    d = local.abs().negate().add(.5).mul(metric)
  }
  const joint = variation.mul(.0024).add(road ? .0032 : .0037)
  const inset = min(d.x, d.y).sub(joint)
  const pixel = fwidth(p).max(.0001)
  const filter = mix(pixel.y, pixel.x, step(d.x, d.y)).mul(.53)
  const body = smoothstep(filter.negate(), filter.add(.002), inset)
  const bevel = smoothstep(0, road ? .014 : .006, inset).oneMinus().mul(body)
  const fine = smoothstep(.21, 1.24, max(pixel.x.div(metric.x), pixel.y.div(metric.y))).oneMinus()
  const mortar = color(road ? 0x645f56 : 0x9c9081)
  const tone = grit.a.sub(.5).mul(.92).add(variation.mul(.14)).add(.94)
  const face = mix(mortar.mul(.74), base.mul(tone), body).mul(bevel.mul(-.17).add(1))
  const average = color(road ? 0x8e8982 : 0x89584b)
  let albedo = mix(average, face, fine)
  const rim = smoothstep(0, road ? .018 : .008, d).oneMinus().mul(local.sign())
  const slope = rim.mul(road ? .324 : .289).mul(fine).add(grit.rg.sub(.5).mul(.37))
  let normal = slope, rough = grit.a.mul(.11).add(.84).sub(body.mul(.065))
  if (lane) {
    const z = p.y.sub(4.08), edge = z.abs()
    const way = step(edge, 2.1).mul(step(.63, normalLocal.y))
    // The worn crowns follow the carriageway, in two gently wandering runs.
    const axis = z.add(p.x.mul(.34).sin().mul(.074)).add(p.x.mul(.12).cos().mul(.16))
    const rut = smoothstep(.038, .184, axis.abs().sub(.735).abs()).oneMinus().mul(way)
    // Keep the road builder's flags, cut kerb joints, channel and grating. Its
    // carriageway vertex colour is about .08 in linear colour space.
    albedo = mix(vec3(1), albedo.mul(12).mul(rut.mul(-.24).add(1)), way)
    normal = slope.mul(way).mul(rut.mul(-.45).add(1))
    rough = rough.sub(rut.mul(.216))
  } else if (road) {
    // Broader patches of worn granite stay visible after individual
    // joints are too small to resolve at the far end of the square.
    const stone = texture(age, vec2(p.x.add(p.y.mul(.28)), p.y.sub(p.x.mul(.23))).mul(vec2(.034, .065)))
    const band = p.y.sub(8.315).mul(1 / 3.2).fract()
    const course = smoothstep(.013, .054, band.sub(.049).abs()).oneMinus()
    albedo = albedo.mul(stone.a.mul(.17).add(stone.g.mul(.15)).add(.87).sub(course.mul(.13)))
  } else {
    const splash = smoothstep(.25, 1.21, positionLocal.y.add(grit.b.mul(.39))).oneMinus()
    albedo = albedo.mul(splash.mul(-.32).add(1))
  }
  m.colorNode = albedo
  m.normalNode = normalMap(vec3(normal.mul(.5).add(.5), 1))
  m.roughnessNode = rough
  return m
}

export function streetFinishes(windows, coat) {
  const kit = createFacadeFinishes({ size: 192, brick: 0x885445, stone: 0xcbbfae, plinth: 0x9e9586,
    metal: 0x465052, sash: 0x564738, variation: .54 })
  const grain = field('Trowelled lime', { size: grainSize })
  const age = field('Cracks and repairs', { size: ageSize })
  function applyCoat([a, b] = makeCoat()) {
    grain.image.data = a
    age.image.data = b
    grain.needsUpdate = age.needsUpdate = true
  }
  const ready = coat ? coat.then(applyCoat) : applyCoat()
  const stains = runoff(windows), { map, setCourses } = settPlan()
  const oakMaps = oak()
  const wood = (tone, vertexColors = false) => new MeshStandardMaterial({ ...oakMaps, color: tone, vertexColors })
  const stone = new MeshStandardNodeMaterial({ vertexColors: true })
  const cut = texture(grain, uv().mul(2.08))
  stone.colorNode = color(0xcfc3af).mul(cut.a.mul(.58).add(.712))
  stone.normalNode = normalMap(vec3(cut.rg, 1), vec2(.76))
  stone.roughnessNode = cut.a.mul(.14).add(.793)
  const slate = new MeshStandardNodeMaterial({ vertexColors: true, roughness: .8 })
  const flake = texture(grain, positionWorld.xy.mul(vec2(1.56, 4.12)))
  const toe = positionGeometry.y.abs().add(flake.r.mul(.009))
  const chipped = smoothstep(.003, .013, toe).oneMinus().mul(.19)
  slate.colorNode = vec3(.68, .769, .895).mul(flake.a.mul(.91).add(.54).add(chipped))
  const rubbed = kit.materials.rubbed
  rubbed.vertexColors = true
  const extras = {
    stone, slate, lime: renderCoat(grain, age, stains), brick: bond(grain), lane: bond(grain, map, true),
    paving: bond(grain, map, false, age), wood: wood(0xdce1eb, true), beam: wood(0xb89c86),
    sash: wood(0xa5abb2), shutter: wood(0x79c6d9), mortar: new MeshStandardMaterial({ color: 0x897e70 }),
    roofBed: new MeshStandardMaterial({ color: 0x343b41 }),
    lead: new MeshStandardMaterial({ color: 0x717c82, metalness: .245, roughness: .56, side: DoubleSide }),
    clay: new MeshStandardMaterial({ color: 0x995841, roughness: .86 })
  }
  for (const [name, m] of Object.entries(extras)) m.name = name
  return {
    materials: { ...kit.materials, ...extras }, setCourses, ready,
    dispose() {
      kit.dispose()
      for (const m of Object.values(extras)) m.dispose()
      for (const t of [grain, age, stains, map, oakMaps.map, oakMaps.normalMap, oakMaps.roughnessMap]) t.dispose()
    }
  }
}
