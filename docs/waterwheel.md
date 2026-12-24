# Water wheels

`konstruktjs/waterwheel` has an overshot wheel with real buckets, the trough that feeds it and a beam pump that it can drive. For a mill with an undershot wheel in a river use [`waterMill`](workshop.md).

Run `npm run dev` and open `/wheel.html`, or `/wheel.html?view=wheel` for the pump.

```js
import { FacadeMesh } from 'konstruktjs/facade'
import { createPumpingWheel, launder, waterFall } from 'konstruktjs/waterwheel'

const works = createPumpingWheel({ radius: 2.1, width: .95, materials, ground: (x, z) => height(x, z) - axle })
works.group.position.y = axle
works.set(time * .7)                         // radians: wheel, crank, beam and pump rods move together

const m = new FacadeMesh()
launder(m, [[0, 4.6, -10], [0, 4.4, -.35]], { width: .7, ground: height })
waterFall(m, [0, 4.5, -.33], [0, 1], { width: .66, to: 4.1 })
scene.add(works.group, m.toGroup(materials))
```

- **Axes.** The wheel turns about x, its middle is the origin. The water arrives from -z over the top, which moves towards +z when the angle grows.
- **Fit.** The trough needs its floor a hand above the wheel, so the drop from the water to the ground must be more than twice the radius.
- **`launder`** follows any line and stands on trestles where the ground lies deeper than `clear`.
- **Parts alone.** `overshotWheel` writes only the wheel into a mesh, `pump: false` leaves the pump out.
- **Materials** are the zones `wood`, `wet`, `iron`, `stone` and `water`. Plain colours stand in for missing ones. Water is a still surface; animate it with your own material.
- **Limits.** The speed of the wheel is yours to choose; nothing is calculated from the flow.
