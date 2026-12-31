// Only the optional konstruktjs/webgpu entry imports this file.
import { CubeUVReflectionMapping, MeshBasicNodeMaterial, TSL } from 'three/webgpu'
import { counts, measures } from '../limits.js'
import { instanceStep, roomKind, roomKinds } from './pane.js'
import { lamp, layers, roomPanels, size } from './panels.js'
import { paneFrame, roomRay } from './ray.js'

const { Fn, If, attribute, cameraWorldMatrix, dFdx, dFdy, drawIndex, equirectUV, float, hash, instanceIndex, int,
  ivec2, materialEnvIntensity, materialEnvRotation, max, min, mix, pmremTexture, positionView, positionViewDirection,
  select, smoothstep, step, texture, textureLoad, uint, uniform, uv, varying, vec2, vec3, vec4 } = TSL

// Draw order changes as BatchedMesh culls/sorts. Look up the persistent
// instance number in the same indirection table as the vertex transform.
function instanceId(builder) {
  const { object } = builder
  if (!object.isBatchedMesh) return object.isInstancedMesh ? instanceIndex : uint(0)
  const table = object._indirectTexture, width = int(table.image.width)
  const slot = int(builder.getDrawIndex() === null ? instanceIndex : drawIndex)
  return textureLoad(table, ivec2(slot.mod(width), slot.div(width))).x
}

// One choice per aperture. Run in the vertex stage even for the cheap far view.
function choices(builder, tag, { seed, kind, daylight, litShare }) {
  const flat = x => varying(x).setInterpolation('flat')
  const id = tag.z.toUint().add(instanceId(builder).mul(uint(instanceStep))).bitAnd(uint(0xffffff)).add(uint(seed))
  const random = i => hash(id.add(uint(i * 92821))).min(.99999)
  const label = select(tag.w.lessThan(0), tag.w.negate().sub(1), tag.w)
  const era = select(label.equal(0), float(kind), label.sub(1))
  // Hash again so the fixed stride of repeated windows cannot line up with
  // the lamp order. The short dimming interval stays fixed for each window.
  const rank = random(9).mul(.98)
  const lit = smoothstep(rank, rank.add(.02), litShare).mul(daylight.oneMinus())
  const cloth = random(1), depth = random(2), tint = random(4), furnishing = random(5)
  const a = flat(vec4(cloth, depth, random(3), tint))
  const b = flat(vec4(furnishing, random(6), era, step(0, tag.w)))
  const shop = era.equal(4), modern = era.equal(5)
  const ceiling = select(era.lessThan(2).or(shop), 0, select(modern, 2, 1)).add(layers.ceiling)
  const floor = select(shop.or(era.equal(0)), 1, 0).add(layers.floor)
  const fabric = step(.32, cloth).add(step(.53, cloth)).add(step(.69, cloth))
    .add(step(.89, cloth).mul(step(era, 4)))
  const sill = select(shop, 2, furnishing.mul(3).floor()).add(layers.sill)
  const paintings = flat(vec4(ceiling, floor, fabric, sill))
  const sun = daylight.mul(select(random(7).lessThan(.16), .055, random(8).mul(.47).add(.69)))
  const radiance = mix(vec3(1, .406, .104), vec3(1, .666, .345), step(3, era)).mul(lit)
  const light = flat(vec4(radiance, sun))
  const wash = mix(vec3(.103, .084, .075), vec3(.067, .092, .115), tint)
  const average = flat(vec3(.006, .009, .014).add(wash.mul(sun)).add(radiance.mul(depth.mul(.18).add(.16))))
  return { a, b, paintings, sun: light.w, warm: light.xyz, kind: b.z, glazed: b.w, average }
}

// No scene capture. Cube and equirectangular maps use a single explicit-LOD
// lookup. A prefiltered scene uses Three's own cube-UV convention.
function reflection(builder, direction, roughness, day) {
  const env = builder.environmentNode
  if (!env) {
    const sky = smoothstep(-.065, .12, direction.y)
    return mix(vec3(.085, .069, .056), vec3(.56, .74, .94), sky)
      .mul(day.mul(.96).add(.04)).mul(direction.y.abs().mul(.55).add(.73))
  }
  const map = env.value
  let sample
  if (map?.isPMREMTexture || map?.mapping === CubeUVReflectionMapping) {
    sample = pmremTexture(map, direction, roughness)
  } else if (env.isTextureNode) {
    const at = env.isCubeTextureNode ? direction : equirectUV(materialEnvRotation.mul(direction).xyz)
    sample = env.sample(at).level(roughness.mul(7))
  } else {
    sample = env.context({ getUV: () => direction, getTextureLevel: () => roughness })
  }
  return sample.rgb.mul(materialEnvIntensity)
}

function glazing(builder, colour, frame, uv, pixel, r, { glass, bars, daylight }) {
  const { right, up, normal, width, height } = frame
  const p = uv.sub(.5).mul(vec2(width, height))
  const lead = bars ? float(Number(bars === 'lead')) : step(r.kind, 1)
  const divided = bars ? float(Number(bars !== 'none')) : step(r.kind, 4)
  const crown = glass ? float(Number(glass === 'crown')) : step(r.kind, 1)
  const old = glass ? float(Number(glass !== 'clear')) : step(r.kind, 4)
  const diamond = vec2(p.x.add(p.y.mul(.72)), p.x.sub(p.y.mul(.72))).div(.225)
  const grid = mix(uv.mul(vec2(2, 3)), diamond, lead).mul(divided)
  const cell = grid.floor(), q = grid.fract().sub(.5)
  const pitch = mix(vec2(width, height).div(vec2(2, 3)), vec2(.182), lead)
  const edges = q.abs().oneMinus().sub(.5).mul(pitch)
  const joint = min(edges.x, edges.y)
  const margin = uv.sub(.5).abs().negate().add(.5).mul(vec2(width, height))
  const edge = min(min(margin.x, margin.y), mix(1, joint, divided))

  // Every little light has its own pair of slopes. The blown disc has
  // concentric waves, drawn cylinder glass has long, nearly parallel ones.
  const phase = cell.dot(vec2(.3819, .5367)).add(r.a.w)
  const tilt = vec2(phase, cell.dot(vec2(.713, .399)).add(r.b.x)).fract().sub(.5)
  const centred = mix(uv.sub(.5), q, divided).add(tilt.mul(.47))
  const ring = centred.length().mul(39).add(phase).sin().mul(centred)
  const streak = p.x.mul(53).add(p.y.mul(2)).add(phase).sin()
  const wave = mix(vec2(streak.mul(.5), streak.mul(.12)), ring, crown)
  const detail = smoothstep(.007, .054, pixel).oneMinus()
  const slope = tilt.mul(.084).add(wave.mul(.031).mul(detail)).mul(old.mul(.9).add(.1))
  const n = normal.add(right.mul(slope.x)).add(up.mul(slope.y)).normalize()
  const direction = positionViewDirection.negate().reflect(n).transformDirection(cameraWorldMatrix).toVar()
  const fresnel = positionViewDirection.dot(n).abs().clamp().oneMinus().pow(5).mul(.957).add(.043)
  const dust = smoothstep(0, .028, edge).oneMinus().mul(.46).mul(old.mul(.58).add(.42))
  const roughness = dust.mul(.44).add(old.mul(.061)).add(.047).add(detail.oneMinus().mul(.15))
  const sky = reflection(builder, direction, roughness, daylight)
  const outside = daylight.mul(.96).add(.04)
  const through = colour.mul(vec3(.89, .954, .91)).mul(tilt.x.mul(old).mul(.093).add(1))
  const pane = mix(mix(through, sky, fresnel), vec3(.245, .218, .165).mul(outside), dust)
  const radius = mix(.014, .0045, lead), aa = pixel.mul(.62).max(.0003)
  const coverage = smoothstep(radius.sub(aa), radius.add(aa), joint).oneMinus()
    .mul(radius.div(aa).min(1)).mul(divided)
  const bead = smoothstep(0, radius, joint).mul(.65).add(.52)
  const bar = mix(vec3(.132, .073, .036), vec3(.052, .056, .055), lead).mul(bead).mul(outside)
  return mix(colour, mix(pane, bar, coverage), r.glazed)
}

function interior(frame, uv, pixel, r, options, map) {
  const { a, b, kind, sun, warm, paintings } = r
  const pane = vec2(frame.width, frame.height)
  const sill = float(.78), width = max(3.35, frame.width.add(1.75)).add(a.z.mul(.49))
  const height = max(2.64, frame.height.add(1.13))
  const depth = a.y.mul(.24).add(.88).mul(options.depth)
  const ray = roomRay(TSL, frame, positionViewDirection, uv, width, sill, height, depth)
  const back = step(depth, ray.z), side = step(ray.side, ray.horizontal).mul(back.oneMinus())
  const flat = back.add(side).oneMinus()
  const hit = vec3(ray.x, ray.y, ray.z)
  const u = ray.x.div(width).add(.5), v = ray.y.div(height), along = ray.z.div(depth)
  const mirror = step(.5, a.x)
  const flip = x => mix(x, x.oneMinus(), mirror)
  const wallUV = vec2(flip(mix(u, mix(along, along.oneMinus(), step(0, ray.x)), side)), v)
  const surfaceUV = mix(wallUV, vec2(u, along), flat)
  const alt = step(.5, b.x)
  const wall = kind.add(mix(alt, alt.oneMinus(), side).mul(roomKinds.length))
  const face = mix(wall, mix(paintings.y, paintings.x, step(.5, v)), flat)
  const read = (index, coord, metres) => map.sample(coord).depth(index).level(pixel.mul(size).div(metres).max(1).log2())
  const paint = read(face, surfaceUV, height.mul(.7)).rgb
  const tint = mix(vec3(1.12, .91, .75), vec3(.72, .96, 1.09), a.w)
  const seam = surfaceUV.sub(.5).abs()
  const contact = smoothstep(.427, .5, max(seam.x, seam.y)).mul(-.49).add(1)

  const furnitureZ = depth.mul(b.y.mul(.21).add(.33)), table = ray.at(furnitureZ)
  const source = vec3(flip(float(lamp[0] / size)).sub(.5).mul(width), height.mul(lamp[1] / size), furnitureZ)
  const distance2 = v => v.dot(v)
  // A soft rectangular aperture. Daylight falls off with depth and with
  // lateral distance from the opening, including across the floor.
  function light(point) {
    const outside = point.xy.sub(vec2(0, sill.add(frame.height.mul(.4)))).abs().sub(pane.mul(.5)).max(0)
    const daylight = sun.mul(float(.98).div(point.z.mul(point.z).mul(.54).add(distance2(outside).mul(1.45)).add(1)).add(.048))
    const lampLight = float(1.77).div(distance2(point.sub(source)).add(.71)).add(.055)
    return vec3(.93, .97, 1).mul(daylight).add(warm.mul(lampLight)).add(.006)
  }
  // Ground the cutout on the floor, with a wider shadow under the workbench.
  const footprint = vec2(flip(u).sub(.44).div(mix(.42, .27, step(.5, kind.sub(4).abs()))),
    ray.z.sub(furnitureZ).mul(1.95))
  const shade = smoothstep(.32, 1.48, distance2(footprint)).mul(.48).add(.52)
  const room = paint.mul(tint).mul(contact).mul(light(hit)).mul(mix(shade, 1, step(.01, ray.y)))
  const tableUV = vec2(flip(table.x.div(width).add(.5)), table.y.div(height))
  const furniture = read(kind.add(layers.furniture), tableUV, height)
  const point = vec3(table.x, table.y, furnitureZ)
  const falloff = distance2(point.sub(source))
  const bulb = float(.012).div(falloff.add(.003)).add(smoothstep(.00024, .0028, falloff).oneMinus().mul(3))
  const objects = room.mul(furniture.a.oneMinus()).add(furniture.rgb.mul(light(point))).add(warm.mul(bulb))
  const behind = mix(room, objects, step(furnitureZ, ray.z))

  // The second layer sits just inside the reveal. Both cloth and still
  // life move with the sill. The net lets the light and furnishings through.
  const near = ray.at(.105), local = vec2(near.x, near.y.sub(sill))
  const frontUV = local.div(pane).add(vec2(.5, 0))
  const fabric = paintings.z
  const cloth = read(fabric.add(layers.curtain), frontUV, min(frame.width, frame.height))
  const density = mix(.29, .96, step(.5, fabric.sub(3).abs()))
  const dye = mix(vec3(.33, .09, .057), vec3(.105, .238, .21), b.y)
  const linen = mix(dye, vec3(1), max(step(2.5, fabric), step(.61, a.w)))
  const clothLight = vec3(sun.mul(.45).add(.009)).add(warm.mul(.53)).add(behind.mul(.28))
  const veiled = behind.mul(cloth.a.mul(density).oneMinus()).add(cloth.rgb.mul(linen).mul(clothLight).mul(density))
  const potSize = min(.52, frame.width.mul(.58))
  const potUV = vec2(flip(frontUV.x).sub(.29).mul(frame.width), local.y).div(potSize).add(vec2(.5, 0))
  const border = potUV.sub(.5).abs()
  const pot = read(paintings.w, potUV, potSize).mul(step(max(border.x, border.y), .5))
  const still = veiled.mul(pot.a.oneMinus()).add(pot.rgb.mul(vec3(sun.mul(.92).add(.012)).add(warm.mul(.24))))
  const furnished = mix(veiled, still, step(.38, a.z))
  const margin = frontUV.sub(.5).abs().negate().add(.5).mul(pane)
  const inset = min(margin.x, margin.y)
  const lining = vec3(.32, .21, .116).mul(sun.mul(mix(.87, .21, step(0, local.y))).add(.01)).add(warm.mul(.064))
  return mix(lining, furnished, smoothstep(pixel.negate(), pixel, inset).mul(step(.105, ray.z)))
}

function roomColour(options, panels) {
  const map = texture(panels)
  return Fn(builder => {
    const tag = builder.hasGeometryAttribute('roomPane') ? attribute('roomPane', 'vec4') : vec4(uv(), 0, 0)
    const r = choices(builder, tag, options)
    const colour = r.average.toVar('roomColour')
    const distance = positionView.length()
    // Derivatives stay in uniform control flow. Every texture sample in the
    // distance branch has an explicit level, including on the WebGL 2 backend.
    const dx = dFdx(positionView).toVar(), dy = dFdy(positionView).toVar()
    const du = dFdx(tag.xy).toVar(), dv = dFdy(tag.xy).toVar()
    If(distance.lessThan(options.fadeDistance), () => {
      const frame = paneFrame(TSL, dx, dy, du, dv)
      const pixel = max(dx.length(), dy.length()).max(.0001)
      const room = interior(frame, tag.xy, pixel, r, options, map)
      const near = glazing(builder, room, frame, tag.xy, pixel, r, options)
      colour.assign(mix(near, r.average, smoothstep(options.fadeDistance * .68, options.fadeDistance, distance)))
    })
    return vec4(colour, 1)
  })()
}

/** Opaque window for WebGPURenderer. A plain plane uses full-range UVs. */
export function createRoomMaterial({ kind = 'renaissance', seed = 1, depth = 3.8, fadeDistance = 48,
  daylight = 1, litShare = .3, glass, bars } = {}) {
  const index = roomKind(kind)
  counts({ seed }, -2147483648, 4294967295)
  measures({ depth }, 1, 24)
  measures({ fadeDistance }, 1, 100000)
  if (glass !== undefined && !['crown', 'cylinder', 'clear'].includes(glass)) throw new RangeError('Choose crown, cylinder or clear glass.')
  if (bars !== undefined && !['lead', 'timber', 'none'].includes(bars)) throw new RangeError('Choose lead, timber or none for bars.')
  const material = new MeshBasicNodeMaterial({ name: 'Window rooms' })
  material.isRoomMaterial = true
  const day = uniform(1), share = uniform(0)
  material.setLighting = ({ daylight = day.value, litShare = share.value }) => {
    measures({ daylight, litShare }, 0, 1)
    day.value = daylight
    share.value = litShare
    return material
  }
  material.setLighting({ daylight, litShare })
  material.fragmentNode = roomColour({ kind: index, seed: seed >>> 0, depth, fadeDistance, glass, bars,
    daylight: day, litShare: share }, roomPanels(material))
  return material
}
