import * as THREE from 'three'
import * as F from 'konstruktjs/facade'

export const farmFinishes = () => ({
  plaster: new THREE.MeshStandardMaterial({ color: 0xcfc3a8, roughness: .95 }), tile: new THREE.MeshStandardMaterial({ color: 0x86452f, roughness: .9 }),
  shutter: new THREE.MeshStandardMaterial({ color: 0x3f5a42, roughness: .7 }), stripe: new THREE.MeshStandardMaterial({ color: 0xe0d8c0, roughness: .7 }), sash: new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: .6 })
})
/** A made-up farmhouse with casements, shutters and a door behind a gateway of moulded piers and wrought iron. */
export function farmBay() {
  const m = new F.FacadeMesh(), f = new F.Frame([-5, -5], [5, -5]), gable = new F.Frame([5, -5], [5, -12]), wall = 'plaster'
  const low = [[1.05, 'boards', 'chevron', 174], [3.15, 'boards', 'cross', [174, 95]], [6.95, 'panel', null, 174], [8.95, 'louvre', null, [40, 174]]].map(([s, ...r]) => [{ s, y: 1, w: .95, h: 1.35 }, ...r]), door = { s: 5.1, y: .15, w: 1.2, h: 2.5, head: 'round' }
  m.face(f, [[0, 0], [10, 0], [10, 3.3], [0, 3.3]], wall, { holes: [...low.map(([o]) => F.openingOutline(o)), F.openingOutline(door)], reveal: .2 })
  low.forEach(([o, style, pattern, open], i) => { F.surround(m, f, o, { width: .12, depth: .03, sill: true }); F.casement(m, f, o, { open: i === 1 ? 50 : 0, curtain: i === 1 ? null : 'curtain' }); F.shutters(m, f, o, { style, pattern, open }) })
  F.surround(m, f, door, { width: .16, depth: .04 }); F.boardDoor(m, f, door, { open: 35 }); m.box(f, 4.2, 6, 0, .15, 0, .6, 'stone')
  const attic = { s: 3.5, y: 4.2, w: .9, h: 1.2 }
  m.face(gable, [[0, 0], [7, 0], [7, 3.3], [3.5, 7], [0, 3.3]], wall, { holes: [F.openingOutline(attic)], reveal: .2 }); F.casement(m, gable, attic); F.shutters(m, gable, attic)
  for (const [a, b] of [[f, 10], [new F.Frame([5, -12], [-5, -12]), 10]]) m.polygon([a.at(-.3, 3.05, .3), a.at(b + .3, 3.05, .3), a.at(b + .3, 7.05, -3.5), a.at(-.3, 7.05, -3.5)], 'tile')
  const g = new F.Frame([-6, 4], [6, 4])
  for (const s of [4, 8]) F.gatePier(m, g, s, 0, { width: .85, height: 3.6 })
  for (const s of [1.9, 10.1]) F.gatePier(m, g, s, 0, { width: .6, height: 2.5, base: .4 })
  F.ironGate(m, g, 4.43, 7.57, 0, { height: 2.3, open: [55, 0] })
  F.ironGate(m, g, 2.21, 3.57, 0, { height: 1.7, leaves: 1, crown: 'arched', rise: .25 }); F.ironGate(m, g, 8.43, 9.79, 0, { height: 1.7, leaves: 1, crown: 'arched', rise: .25 })
  for (const [a, b] of [[-2, 1.6], [10.4, 14]]) { m.box(g, a, b, 0, 1.7, -.2, .2, wall); m.box(g, a, b, 1.7, 1.82, -.27, .27, 'stone') }
  return m
}
