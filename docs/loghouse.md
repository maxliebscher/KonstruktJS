# Log houses

`konstruktjs/loghouse` builds a block house from round logs: notched corners, moss between the logs, a boarded roof on poles, small windows, a door, a bell on the ridge. It writes into a `FacadeMesh` of [konstruktjs/facade](facade.md), so it can share a mesh and materials with other parts.

Run `npm run dev` and open `/wheel.html` for two houses beside a [water wheel](waterwheel.md), `/wheel.html?view=house` for the corners.

```js
import { FacadeMesh } from 'konstruktjs/facade'
import { logHouse } from 'konstruktjs/loghouse'

const m = new FacadeMesh()
logHouse(m, {
  position: [0, 0, 0], width: 4.6, depth: 3.8, height: 2.8, bell: true,
  openings: {
    front: [{ s: 1.4, y: 1.35, w: .72, h: .55 }, { s: 3.2, y: 1.35, w: .72, h: .55 }],
    right: [{ s: 1.9, y: 0, w: .95, h: 1.95, door: true }]
  }
})
scene.add(m.toGroup({ log, logEnd, chink, board, window: glass, iron }))
```

- **Sides** are `front`, `right`, `back` and `left`, seen with the front along +z. `s` runs from the left corner of a wall as seen from outside.
- **Roof** is `hipped` or `gabled`. `hip` is the length of a hip as a share of the depth: small values give a long ridge and steep ends.
- **Windows** can use a shared [room material](rooms.md) on WebGPURenderer. Pass `rooms` to `logHouse` or its `FacadeMesh`. Each opening accepts `roomKind` and `roomId`. Doors keep their boards.
- **Grain** runs along V of the texture, in metres. Paint wood with the grain upright.
- **Result** holds the height of eaves and ridge above the floor, the place of the bell and the outline on plan for collisions.
- **Limits.** The house is a shell without floor and rooms. A house of 4.6 × 3.8 m has about 5,000 to 8,000 triangles.
