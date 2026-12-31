// The worker and synchronous fallback share this DOM-free generator.
// Relative imports also work in a module worker without an import map.
import { plasterAge, plasterTile } from '../src/plaster/tiles.js'

export const grainSize = 256, ageSize = 384
export function makeCoat() {
  const grain = plasterTile('trowelSmoothed', { size: grainSize, seed: 13 })
  const age = plasterAge({ size: ageSize, seed: 31 })
  return [grain.data, age.data]
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const fields = makeCoat()
  self.postMessage(fields, fields.map(a => a.buffer))
  self.close()
}
