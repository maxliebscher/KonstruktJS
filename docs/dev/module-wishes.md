# Demo integration

## FeldenEngine

The window study needs a public revision of `createFramePath` that accepts a borrowed `WebGPURenderer` on both native WebGPU and its WebGL 2 backend. The older fallback creates a plain `WebGLRenderer`, which cannot draw the TSL window material. Pin the compatible revision for the demo when available. Until then the page uses the minimal example’s direct Three.js setup.

## KonstruktJS

The street study uses the toll bridge’s lantern on a pavement. A standalone lantern builder could expose its centre and the glazing range for a host light. The [roof study](../../demo/rooms-roof.js) also shows the eaves gutters, downpipes and rooflight flashing needed alongside the roof module’s valley gutters.
