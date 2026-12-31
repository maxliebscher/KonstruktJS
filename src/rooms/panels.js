// Small, unlit paintings, y up. No canvas or image files. Each slice has
// its own mip chain so even the narrowest view cannot bleed into a neighbour.
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'
import { Painting } from '../gothic/glass.js'
import { draw } from '../facade/drapery.js'
import { roomKinds } from './pane.js'

export const layers = { walls: 0, furniture: 12, floor: 18, ceiling: 20, curtain: 23, sill: 28, count: 31 }
export const size = 256
export const lamp = [110, 110]

// Extend the glass painter's subpixel coverage to cutouts. RGB starts at
// black, so the transparent part never contributes a bright outline.
class Panel extends Painting {
  constructor() { super(size, size, 1); this.data.fill(0) }
  cover(shapes, put) {
    super.cover(shapes, (k, t, x, y) => {
      put(k, t, x, y)
      const a = k * 4 + 3
      this.data[a] += (255 - this.data[a]) * t
    })
  }
  rect(x, y, w, h, c, t) { this.fill([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], c, t) }
  oval(x, y, w, h, c, t) {
    this.fill(Array.from({ length: 20 }, (_, i) => [x + w * Math.cos(i * Math.PI / 10), y + h * Math.sin(i * Math.PI / 10)]), c, t)
  }
  border(x, y, w, h, band, c, inner) {
    this.rect(x, y, w, h, 0x372417)
    this.rect(x + 1, y + 1, w - 2, h - 2, c)
    this.rect(x + 1, y + h - 2, w - 2, 1, 0xffe6ad, .55)
    this.rect(x + band, y + band, w - 2 * band, h - 2 * band, inner)
    this.rect(x + band, y + band, w - 2 * band, 1, 0xffdb94, .36)
  }
}

const dark = 0x402c22, oak = 0x845534, brass = 0xd8a852, porcelain = 0xe7dcb9
function jar(p, x, y, r, c) {
  p.oval(x, y + r, r, r, c)
  p.rect(x - .5 * r, y + 1.55 * r, r, .55 * r, c)
  p.oval(x, y + 2.1 * r, r * .62, r * .15, dark)
  p.rect(x - .6 * r, y + 1.9 * r, r * 1.2, r * .14, brass)
  p.oval(x - r * .48, y + r * 1.27, r * .14, r * .32, 0xfff8dc, .64)
  p.oval(x, y + .14 * r, r * .64, .15 * r, dark, .52)
}

function shelf(p, x, y, w, books, seed) {
  p.rect(x + 4, y - 4, w, 75, dark, .42)
  p.border(x, y, w, 76, 4, oak, 0x33231e)
  for (let i = 0; i < 3; i++) {
    const b = y + 4 + 23 * i
    p.rect(x, b - 3, w, 3, 0xa5794e)
    for (let j = 5; j < w - 8;) {
      const n = draw(j + seed, i), r = 4 + n * 3
      if (books && i !== 1) {
        const c = [0x66332c, 0xa17a4f, 0x304948, 0xcbb78e, 0x724636][Math.floor(n * 5)]
        p.rect(x + j, b, 3, r * 2.6, c)
        p.rect(x + j, b + r * 2, 3, 1, brass)
        j += 4
      } else {
        if (j + 2 * r < w - 4) jar(p, x + j + r, b, r, n < .55 ? porcelain : 0x738872)
        j += 17
      }
    }
  }
  p.rect(x - 2, y + 75, w + 4, 3, 0xaf8151)
}

function stove(p, x) {
  p.rect(x + 17, 146, 12, 110, 0x49453a)
  p.rect(x + 3, 0, 49, 143, dark, .55)
  p.rect(x, 0, 46, 148, 0x254338)
  for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) {
    const a = x + 1 + 11 * i, b = 5 + 15 * j
    p.rect(a, b, 10, 14, 0x598165)
    p.oval(a + 5, b + 7, 4, 5, 0x40694f)
    p.oval(a + 4, b + 9, 2, 2, 0xc0c696, .72)
  }
  for (const y of [2, 81, 140, 147]) p.rect(x - 2, y, 50, 4, 0x94af81)
  p.border(x + 11, 16, 24, 31, 3, 0x5b5241, 0x2a2520)
  p.oval(x + 31, 30, 2, 2, brass)
}

function picture(p, x, y, gilt) {
  p.rect(x + 3, y - 3, 58, 46, 0x332421, .46)
  p.border(x, y, 58, 46, 5, gilt ? brass : oak, porcelain)
  p.rect(x + 7, y + 7, 44, 32, 0x91a6aa)
  p.oval(x + 38, y + 30, 5, 6, 0xffdda0)
  p.fill([[x + 7, y + 20], [x + 16, y + 27], [x + 35, y + 17], [x + 51, y + 23],
    [x + 51, y + 7], [x + 7, y + 7]], 0x445850)
  p.fill([[x + 16, y + 7], [x + 34, y + 17], [x + 30, y + 7]], 0xc1ac80)
}

function wall(p, kind, other) {
  const plain = kind === 0, rich = kind === 1 || kind === 2, shop = kind === 4, modern = kind === 5
  const plaster = [0xc1ae8d, 0xdcc4a1, 0xb9c3aa, 0xceb894, 0xb8ab93, 0xe7e2d9][kind]
  p.rect(0, 0, 256, 256, plaster)
  if (plain || shop) {
    for (const x of [6, 124, 234]) p.rect(x, 0, 11, 256, dark)
    p.rect(0, 209, 256, 12, oak)
    p.line([[18, 139], [76, 211]], 8, oak)
    p.line([[174, 211], [235, 133]], 8, oak)
  } else if (!modern) {
    for (let x = 0; x < 256; x += 16) {
      p.rect(x, 0, 4, 256, 0xffe2b4, .27)
      if (kind !== 1) for (let j = 0; j < 7; j++) {
        const y = 81 + j * 25
        p.fill([[x + 2, y], [x + 5, y + 7], [x + 2, y + 14], [x - 1, y + 7]], 0x714832, .22)
      }
    }
    for (let x = 0; x < 256; x += 32) p.border(x, 4, 33, 66, 4, rich ? oak : 0xb4a07c, rich ? 0x694029 : 0x917455)
    p.rect(0, 69, 256, 4, dark)
    p.rect(0, 73, 256, 2, brass)
  }
  p.rect(0, 0, 256, 8, modern ? 0xbab5a8 : dark)
  p.rect(0, 242, 256, 14, rich ? porcelain : dark)
  if (rich) for (const y of [241, 247, 252]) p.rect(0, y, 256, 2, 0xa99771)

  if (!other) {
    const x = plain ? 34 : 24
    p.rect(x + 6, 0, 78, 186, dark, .4)
    p.border(x, -6, 78, 195, 7, modern ? 0xf2e5d6 : oak, modern ? 0xbab6a9 : 0x513627)
    if (plain || shop) {
      for (let i = 0; i < 6; i++) p.rect(x + 8 + i * 10, 0, 9, 180, 0x775135)
      for (const y of [26, 142]) p.rect(x + 8, y, 48, 5, 0x312922)
    } else if (!modern) for (const a of [10, 41]) for (const [b, h] of [[12, 54], [81, 92]]) p.border(x + a, b, 27, h, 4, oak, 0x68442d)
    p.oval(x + 62, 81, 3.5, 4, brass)
    if (rich || modern || kind === 3) picture(p, 140, 116, rich)
    else shelf(p, 142, 87, 80, false, kind)
  } else {
    shelf(p, 23, 86, 88, !plain && !shop, 32 + kind)
    if (kind >= 1 && kind <= 3) stove(p, 174)
    else if (modern) picture(p, 150, 128, false)
    else {
      p.rect(144, 158, 75, 4, oak)
      for (let i = 0; i < 5; i++) {
        const x = 151 + i * 14, l = 22 + draw(i, kind) * 32
        p.rect(x, 162 - l, 3, l, dark)
        p.rect(x - 3, 159 - l, 9, 11, 0x666356)
      }
    }
  }
}

function furniture(p, kind) {
  const modern = kind === 5, shop = kind === 4, pendant = shop || modern, old = kind < 2
  const timber = modern ? 0xc7ab85 : oak, edge = modern ? 0x524d48 : dark
  const [x, y] = lamp, left = shop ? 20 : 49, right = shop ? 223 : 175
  for (const a of [left + 6, right - 16]) {
    p.rect(a, 0, 9, 65, edge)
    p.rect(a + 1, 0, 3, 65, timber)
    if (kind === 1 || kind === 2) for (const b of [8, 41, 52]) p.oval(a + 4, b, 6, 6, timber)
  }
  if (old || shop) p.rect(left + 14, 15, right - left - 29, 5, edge)
  p.rect(left, 59, right - left, 10, edge)
  p.rect(left - 4, 69, right - left + 8, 5, timber)
  p.rect(left - 4, 73, right - left + 8, 2, 0xe2bc83)
  if (!old && !shop) {
    p.fill([[63, 75], [99, 75], [95, 39], [67, 42]], modern ? 0x6e918c : 0x9f4338)
    p.rect(68, 45, 26, 2, porcelain)
    for (let i = 0; i < 3; i++) p.rect(70 + 2 * i, 75 + i * 4, 18, 4, [0x632923, 0xd0ae6e, 0x37534d][i])
  }
  jar(p, 148, 75, 10, shop ? 0xb66039 : porcelain)
  if (shop) {
    p.rect(35, 75, 26, 13, dark)
    for (const x of [38, 45, 52]) p.line([[x, 85], [x - 5, 103]], 3, timber)
    p.rect(183, 62, 13, 26, 0x3f4548)
    p.rect(175, 85, 29, 6, 0x766857)
  }
  if (pendant) {
    p.rect(x - 1, y + 6, 2, 146, 0x2e2927)
    p.fill([[x - 17, y + 2], [x - 4, y + 18], [x + 4, y + 18], [x + 17, y + 2]], modern ? 0xc99247 : 0x31564f)
    p.oval(x, y + 2, 17, 3, porcelain)
  } else {
    p.oval(x, 77, 9, 2.5, brass)
    p.rect(x - 2, 78, 4, 15, brass)
    p.oval(x, 92, 6, 2.4, brass)
    p.rect(x - 2, 92, 4, 13, porcelain)
    if (kind === 3) p.oval(x, 103, 8, 13, 0xe2bc89)
  }
}

function horizontal(p, i) {
  const boards = i === 0 || i === 2
  p.rect(0, 0, 256, 256, boards ? 0x533926 : 0xb9ae91)
  if (boards) {
    for (let x = 0; x < 256; x += 16) {
      p.rect(x, 0, 15, 256, draw(x, i) < .5 ? 0xa57951 : 0x946546)
      p.rect(x + 1, 0, 1, 256, 0xd7b082, .45)
      p.rect(x, draw(x, 27) * 256, 15, 1, dark)
    }
    if (i === 2) for (let y = 16; y < 256; y += 50) {
      p.rect(0, y - 5, 256, 22, dark, .48)
      p.rect(0, y, 256, 12, dark)
      p.rect(0, y + 10, 256, 2, oak)
    }
  } else if (i === 1) {
    for (let x = 0; x < 256; x += 32) for (let y = 0; y < 256; y += 32)
      p.rect(x, y, 31, 31, (x + y) % 64 ? 0x776451 : 0xb28462)
  } else if (i === 3) {
    for (const x of [3, 10, 23]) p.border(x, x, 256 - 2 * x, 256 - 2 * x, 4, 0xbfae8a, porcelain)
    for (const r of [36, 32, 24, 21, 14]) p.oval(128, 128, r, r, r % 3 ? 0xc3ac84 : porcelain)
    for (let j = 0; j < 12; j++) p.oval(128 + 18 * Math.sin(j * Math.PI / 6), 128 + 18 * Math.cos(j * Math.PI / 6), 4, 4, porcelain)
  } else p.rect(0, 0, 256, 256, 0xe9e5d7)
}

function curtain(p, i) {
  if (i === 4) {
    for (const x of [0, 196]) {
      p.rect(x, 0, 60, 256, 0x372c23)
      for (let y = 0; y < 256; y += 12) {
        p.rect(x, y, 60, 10, 0x746047)
        p.rect(x, y + 8, 60, 2, 0xb29568)
      }
      p.rect(x + (x ? 0 : 55), 0, 5, 256, 0x493127)
    }
    return
  }
  const net = i === 3, spread = [49, 87, 130, 132][i]
  for (const side of [0, 1]) {
    const edge = y => spread - (i < 2 ? Math.sin(Math.PI * (y / 256) ** .68) * (i ? 23 : 26) : 0) + 1.8 * Math.sin(y / 48 + side)
    const curve = Array.from({ length: 33 }, (_, j) => [edge(j * 8), j * 8])
    p.place(side * 256, 0, 1, () => {
      p.fill([[0, 0], ...curve, [0, 256]], (x, y) => {
        const w = x / edge(y) * spread, t = w * .32 + .75 * Math.sin(w * .47 + y * .005) + .21 * Math.sin(y * .056)
        const fold = .76 + .2 * Math.sin(t) + .085 * Math.sin(2 * t + .5)
        const lace = net && (Math.floor(x / 2 + y / 3) % 3 === 0 || Math.floor(x / 2 - y / 3) % 3 === 0)
        const border = Math.abs(edge(y) - x - 5) < 1.5 || Math.abs(y - 9 - 2 * Math.sin(t)) < 1.4
        const f = fold * (lace ? .72 : 1)
        return border ? [194 * f, 154 * f, 84 * f] : [249 * f, 239 * f, 217 * f]
      })
      if (i === 0) {
        p.rect(0, 83, 25, 6, 0xb88847)
        p.line([[21, 86], [26, 79], [23, 58]], 2, brass)
        p.fill([[23, 64], [18, 49], [27, 49]], brass)
      }
    }, side ? -1 : 1)
  }
}

function sill(p, i) {
  if (i === 2) {
    jar(p, 89, 2, 46, 0x87a5a2)
    jar(p, 159, 2, 31, 0xc0794c)
    jar(p, 194, 2, 15, porcelain)
    return
  }
  for (let j = 0; j < 13; j++) {
    const x = 33 + draw(j, i) * 190, y = 120 + draw(j, 38 + i) * 106
    p.line([[120, 59], [111 + (x - 120) * .45, y - 53], [x, y]], 2.2, 0x42552a)
    p.fill([[x, y], [x - 23, y - 6], [x - 29, y + 4], [x - 13, y + 6]], j % 2 ? 0x748e44 : 0x445c2d)
    if (j % 3) {
      for (let a = 0; a < 6; a++) p.oval(x + 8 * Math.cos(a * Math.PI / 3), y + 8 * Math.sin(a * Math.PI / 3), 7, 7,
        i ? 0xf3e1b5 : (j + a) % 2 ? 0xa83632 : 0xe35640)
      p.oval(x, y, 5, 5, 0xe4a636)
    }
  }
  p.fill([[86, 2], [155, 2], [174, 76], [70, 76]], i ? 0x467687 : 0xb56741)
  p.fill([[86, 2], [101, 2], [90, 76], [70, 76]], dark, .35)
  p.rect(66, 64, 112, 16, i ? porcelain : 0xd28a52)
  p.rect(74, 59, 96, 5, dark, .54)
}

function paintPanels() {
  const bytes = size * size * 4, data = new Uint8Array(bytes * layers.count)
  for (let i = 0; i < layers.count; i++) {
    const p = new Panel()
    if (i < layers.furniture) wall(p, i % roomKinds.length, i >= roomKinds.length)
    else if (i < layers.floor) furniture(p, i - layers.furniture)
    else if (i < layers.curtain) horizontal(p, i - layers.floor)
    else if (i < layers.sill) curtain(p, i - layers.curtain)
    else sill(p, i - layers.sill)
    for (let k = 0; k < bytes; k += 4) {
      const a = p.data[k + 3] / 255
      if (!a) continue
      // Fine grain and approximately linear premultiplication at cut edges.
      const shade = (.94 + draw(k, i) * .12) / Math.sqrt(a)
      for (let c = 0; c < 3; c++) p.data[k + c] = Math.min(255, p.data[k + c] * shade)
    }
    data.set(p.data, i * bytes)
  }
  const map = new DataArrayTexture(data, size, size, layers.count)
  map.name = 'KonstruktJS room panels'
  map.colorSpace = SRGBColorSpace
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

// One set for the whole town, even when different streets have different
// lighting controls. The material borrows it until the last dispose().
let panels = null, users = 0
export function roomPanels(material) {
  panels ??= paintPanels()
  users++
  function release() {
    material.removeEventListener('dispose', release)
    if (--users === 0) { panels.dispose(); panels = null }
  }
  material.addEventListener('dispose', release)
  return panels
}
