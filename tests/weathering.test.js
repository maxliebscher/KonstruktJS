import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ShaderLib } from 'three'
import { createWeatheredStone } from '../src/facade/index.js'

const compile = m => { const s = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s); return s }
test('weathering is woven into the standard shader', () => {
  const s = compile(createWeatheredStone()); assert.match(s.vertexShader, /vWeatherP = /)
  for (const part of ['uniform sampler2D wsNoise', 'float dirt = ', 'weatherH( vWeatherP )']) assert.ok(s.fragmentShader.includes(part), part)
  for (const [, name] of s.fragmentShader.matchAll(/\b(ws[A-Z]\w+)/g)) assert.ok(name in s.uniforms, name)
})
test('options reach the uniforms and the material', () => {
  const m = createWeatheredStone({ stone: 0x808080, low: [1, 0x404040], ledges: [[3, .5, .8]], damp: [.4, 1], moss: .2, vertexColors: true, roughness: .8 }), u = m.userData.weathering
  assert.equal(m.vertexColors, true); assert.equal(m.roughness, .8); assert.deepEqual(u.wsLedge.value.slice(0, 3), [3, .5, .8]); assert.equal(u.wsLedge.value.length, 36)
  assert.equal(u.wsZone.value.x, 1); assert.equal(u.wsLow.value.getHex(), 0x404040); assert.equal(u.wsHigh.value.getHex(), 0x808080); assert.equal(u.wsLook.value[0], .2)
  assert.equal(u.wsNoise.value, createWeatheredStone().userData.weathering.wsNoise.value, 'the noise is shared')
})
test('the noise tiles and uses its range', () => {
  const { data, width: n } = createWeatheredStone().userData.weathering.wsNoise.value.image
  for (let k = 0; k < 4; k++) { let lo = 255, hi = 0, seam = 0, step = 0; for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) { const v = data[(y * n + x) * 4 + k]; lo = Math.min(lo, v); hi = Math.max(hi, v) } seam += Math.abs(data[y * n * 4 + k] - data[(y * n + n - 1) * 4 + k]); step += Math.abs(data[(y * n + 99) * 4 + k] - data[(y * n + 98) * 4 + k]) } assert.ok(hi - lo > 100); assert.ok(seam < step * 2.5 + n, `${k} ${seam} ${step}`) }
})
test('wrong input is refused', () => {
  for (const o of [{ moss: 2 }, { grain: -1 }, { ledges: [[1, 0, 1]] }, { ledges: Array(13).fill([1, 1, 1]) }, { damp: [1, 0] }, { low: 3 }]) assert.throws(() => createWeatheredStone(o), RangeError)
})
