import test from 'node:test'
import assert from 'node:assert/strict'
import { buildStructure, createMotionRig } from 'konstruktjs'
import { polygonsOverlap } from '../src/timber/path-layout.js'
import { axis, near, vec } from './river-geometry.js'
import { cap, separation } from './machine-geometry.js'

const levels = ['full','medium','low']
const build = (options={},length=9.6,terrain) => buildStructure('lineShaft',axis(length),options,terrain)

test('a water gauge sets the bearing datum and the wheel clears the bed',()=>{
  const length=9.6, heightAt=x=>Math.abs(x+length/2-1.566)<.7?-1:0
  const m=build({wheelAngle:137},length,{heightAt,waterAt:()=>.12})
  const {wheel,waterY,shaft}=m.plan.lineShaft
  near(waterY,.12)
  near(wheel.pivot.y-wheel.radius+wheel.dip,waterY)
  near(wheel.pivot.y,shaft.pivot.y)
  assert.equal(wheel.paddles,m.plan.parts.filter(p=>p.role==='wheel-paddle').length)
  assert.throws(()=>build({},length,{heightAt,waterAt:()=>null}),/dry/)
  assert.throws(()=>build({waterLevel:0},length,()=>0),/bed/)
  assert.throws(()=>build({wheelAngle:361}),/wheelAngle/)
  m.dispose()
})

for(const detail of levels) {
  test(detail+' working tooth flanks track the lantern over a complete pitch',()=>{
    const m=build({detail}), rig=createMotionRig(m)
    const {gear}=m.plan.lineShaft, parts=role=>m.plan.parts.filter(p=>p.role===role)
    const teeth=parts('drive-cog'), pins=parts('lantern-pin')
    assert.equal(teeth.length,gear.teeth)
    assert.equal(pins.length,gear.pins)
    near(gear.ratio,gear.teeth/gear.pins)
    near(gear.pitchRadius/gear.pinionRadius,gear.ratio)
    near(vec(gear.center).distanceTo(gear.pinion),gear.pitchRadius+gear.pinionRadius)
    assert.ok(teeth[0].bounds.min.x>pins[0].bounds.min.x && teeth[0].bounds.max.x<pins[0].bounds.max.x)
    const project=(id,parts)=>{
      const matrix=rig.group.getObjectByName(id).matrix
      const outlines=parts.map(p=>cap(m,p))
      return ()=>outlines.map(c=>c.map(v=>{
        const p=vec(v).applyMatrix4(matrix)
        return {x:-p.z,z:p.y}
      }))
    }
    const driver=project('wheel',teeth), driven=project('shaft',pins)
    // All teeth use the same cutter and regular pitch. Include the
    // neighbours on either side while the bearing transfers to the next pin.
    for(let i=0;i<=180;i++) {
      rig.set({wheel:i/180*360/gear.teeth})
      const nearby=driver().filter(t=>t.some(p=>p.x>-.248))
      let gap=Infinity
      for(const pin of driven()) for(const tooth of nearby) {
        if(pin.every(p=>p.x>-.09))continue
        assert.ok(!polygonsOverlap(tooth,pin))
        gap=Math.min(gap,separation(pin,tooth),separation(tooth,pin))
      }
      assert.ok(gap>.0008 && gap<.003,'running clearance '+gap)
    }
    rig.dispose()
    m.dispose()
  })

  test(detail+' drive, dog, hammer, crank and guides agree through a full wheel turn',()=>{
    const m=build({wheelAngle:13,detail},8.2), rig=createMotionRig(m)
    const start=m.plan.lineShaft, {gear,saw,hammer}=start
    const node=id=>rig.group.getObjectByName(id).matrix
    const part=role=>m.plan.parts.find(p=>p.role===role)
    const rails=m.plan.parts.filter(p=>p.role==='sash-rail')
    const bench=part('saw-table'), head=part('saw-lintel')
    const blade=part('saw-blade'), guide=part('slide-lining')
    const nearEdge=Math.min(...m.plan.parts.filter(p=>p.role==='saw-table')
      .map(p=>Math.min(Math.abs(p.bounds.min.z),Math.abs(p.bounds.max.z))))
    assert.ok(Math.max(Math.abs(blade.bounds.min.z),Math.abs(blade.bounds.max.z))<nearEdge)
    let strokes=0, contacts=0, high=0, top=-Infinity, low=Infinity, phase='rest'
    for(let i=0;i<=1440;i++) {
      const wheel=i/4
      rig.set({wheel})
      const state=rig.describe(undefined,()=>false).lineShaft
      const {hammer:h,saw:s,shaft}=state
      near(shaft.angle,-wheel*gear.ratio)
      near(vec(hammer.strike).applyMatrix4(node('hammer')).distanceTo(h.strike),0)
      near(vec(hammer.heel).applyMatrix4(node('hammer')).distanceTo(h.heel),0)
      for (let j=0;j<h.dogs.length;j++)
        near(vec(hammer.dogs[j]).applyMatrix4(node('shaft')).distanceTo(h.dogs[j]),0)
      const clearance=Math.min(...h.dogs.map(p=>vec(h.heel).distanceTo(p)))-h.dogRadius-h.heelRadius
      assert.ok(clearance>=-1e-8 && h.strike.y>=h.anvil.y-1e-8)
      if(h.phase==='lifting'){near(clearance,0);contacts++}
      if(h.phase==='rest')near(vec(h.strike).distanceTo(h.anvil),0)
      if(phase==='falling'&&h.phase==='rest')strokes++
      phase=h.phase
      high=Math.max(high,h.strike.y-h.anvil.y)
      near(vec(s.crank).distanceTo(s.pin),s.rod)
      near(vec(s.crank).distanceTo(s.pivot),s.radius)
      near(vec(saw.crank).applyMatrix4(node('shaft')).distanceTo(s.crank),0)
      near(vec(saw.crank).applyMatrix4(node('pitman')).distanceTo(s.crank),0)
      near(vec(saw.pin).applyMatrix4(node('pitman')).distanceTo(s.pin),0)
      near(vec(saw.pin).applyMatrix4(node('sash')).distanceTo(s.pin),0)
      const y=s.pin.y-saw.pin.y
      top=Math.max(top,s.pin.y)
      low=Math.min(low,s.pin.y)
      assert.ok(rails[0].bounds.min.y+y>guide.bounds.min.y)
      assert.ok(rails[1].bounds.max.y+y<head.bounds.min.y)
      assert.ok(blade.bounds.min.y+y<bench.bounds.min.y && blade.bounds.max.y+y>bench.bounds.max.y)
    }
    near(top-low,2*saw.radius)
    assert.equal(strokes,2*gear.ratio)
    assert.ok(high>.35 && contacts>150)
    rig.dispose()
    m.dispose()
  })
}
