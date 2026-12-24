import * as F from 'konstruktjs/facade'

export const curvedFinishes = () => ({ ashlar: F.createAshlar({ stone: '#cfbf9f', stones: [{ color: '#c49a5f', share: .07 }, { color: '#b98f7f', share: .04 }] }) })

/** A made-up concave gateway with a loggia between two straight wings. */
export function curvedBay() {
  const mesh = new F.FacadeMesh(), gate = new F.ArcFrame([-3.6, 0], [3.6, 0], 1.1), L = gate.length, mid = L / 2
  const arch = { s: mid, y: 0, w: 5, h: 5, head: 'round' }, lights = [-2.4, -.8, .8, 2.4].map(x => ({ s: mid + x, y: 7, w: 1.15, h: 2, head: 'round' }))
  mesh.face(gate, [[0, 0], [L, 0], [L, 10], [0, 10]], 'ashlar', { holes: [arch, ...lights].map(F.openingOutline), reveal: .5 })
  mesh.face(gate.out(-1.6), [[0, 6.4], [L, 6.4], [L, 9.6], [0, 9.6]], 'brick')
  F.surround(mesh, gate, arch, { width: .3, depth: .1 })
  for (const o of lights) F.surround(mesh, gate, o, { width: .12 })
  F.ledge(mesh, gate, 0, L, 6.2, F.profiles.string(.22, .3)); F.ledge(mesh, gate, 0, L, 10, F.profiles.cornice(.4, .4))
  F.dentils(mesh, gate, 0, L, 9.8); F.balustrade(mesh, gate, 0, L, 10.4)
  for (const [a, b] of [[-7.6, -3.6], [3.6, 7.6]]) {
    const wing = new F.Frame([a, 0], [b, 0]), o = { s: 2, y: 1.4, w: 1.5, h: 2.6, head: 'segment' }
    mesh.face(wing, [[0, 0], [4, 0], [4, 10], [0, 10]], 'ashlar', { holes: [F.openingOutline(o)], reveal: .3 })
    F.surround(mesh, wing, o); F.windowLights(mesh, wing, o, { cols: 2, rows: [.65] })
    F.ledge(mesh, wing, 0, 4, 6.2, F.profiles.string(.22, .3)); F.ledge(mesh, wing, 0, 4, 10, F.profiles.cornice(.4, .4))
  }
  return mesh
}
