import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { axisLimits, buildStructure, createMotionRig, describePlacement, prepareStructure } from 'konstruktjs'
import { motionFor, motionName, motionRecipe } from '../demo/motion.js'
import { axis, checkSolids, near, vec } from './river-geometry.js'
import { distance } from './machine-geometry.js'

const hoists = [['treadwheelCrane',7.6],['houseHoist',6.9]]
const levels = ['full','medium','low']
const matrix = new Matrix4().makeRotationY(.551).setPosition(31,15,-44)

function journal(m, shaft) {
  assert.ok(shaft.bearings.length >= 2)
  for(const b of shaft.bearings) {
    near(distance(m,b.id,b.position),0,.00001)
    if (!b.supportId) continue
    near(distance(m,b.supportId,b.position),0,.00001)
    near(vec(b.center).sub(shaft.pivot).cross(shaft.axis).length(),0)
  }
}

for (const [kind,length] of [...hoists,['lineShaft',9.6]]) {
  test(kind+' has measured foundations, supported shafts and instanced detail levels', () => {
    const [min,max]=axisLimits(kind)
    assert.throws(()=>buildStructure(kind,axis(min-.01)),/axis/)
    assert.throws(()=>buildStructure(kind,axis(max+.01)),/axis/)
    assert.throws(()=>buildStructure(kind,axis(length),{brake:1}),/boolean/)
    const path=axis(length).map(({x})=>({x:4003+x*.8,z:-321+x*.6}))
    const terrain={heightAt:(x,z)=>12+(x-4003)*.016+(z+321)*.031}
    const t=prepareStructure(kind,path,{seed:93},terrain)
    let budget=25000
    for (const detail of levels) {
      const m=buildStructure(kind,path,{detail,seed:93},terrain)
      const h=m.plan[kind]
      checkSolids(m)
      assert.ok(m.stats.triangles<budget)
      budget=m.stats.triangles
      assert.ok(m.stats.batches<=4)
      for (const {id,position,embed} of m.plan.footings) {
        near(terrain.heightAt(position.x,position.z),position.y)
        assert.ok(embed>0)
        near(m.plan.parts.find(p=>p.id===id).bounds.min.y,position.y-embed)
      }
      for(const shaft of h.drum?[h.drum,h.heel,h.head,...(h.lower?[h.lower]:[])]:[h.wheel,h.shaft,h.hammer])
        journal(m,shaft)
      const group=t.instantiate([{id:'first',matrix:new Matrix4()},{id:'second',matrix}],detail)
      assert.ok(group.group.children.every(o=>o.isInstancedMesh&&o.count===2))
      const q=group.describe(1,()=>false)[kind]
      const check=(a,b)=>near(vec(a).applyMatrix4(matrix).distanceTo(b),0)
      check(h.brake.face,q.brake.face)
      if(h.drum) {
        check(h.hook,q.hook)
        check(h.rope.tangent,q.rope.tangent)
        check(h.drum.bearings[0].center,q.drum.bearings[0].center)
      } else {
        check(h.hammer.strike,q.hammer.strike)
        check(h.saw.pin,q.saw.pin)
      }
      group.dispose()
      m.dispose()
    }
    t.dispose()
  })

  test(kind+' takes up the screw clearance before the shoe meets the disc', () => {
    for (const detail of levels) {
      const m = buildStructure(kind,axis(length),{detail})
      const b = m.plan[kind].brake, rig = createMotionRig(m)
      const shoe = rig.group.getObjectByName('brake').matrix
      const screw = rig.group.getObjectByName('brake-screw').matrix
      const part = role => m.plan.parts.find(p=>p.role===role)
      const along = vec(b.axis), at = p => vec(p).sub(b.face).dot(along)
      const front = part('brake-lining').bounds.max
      const cup = part('thrust-cup').bounds.min, nut = part('brake-nut').bounds.max
      near(at(part('brake-flange').bounds.min),0)
      for (let i=0;i<=64;i++) {
        const travel = b.stop*i/64
        rig.set({brake:travel})
        near(at(vec(front).applyMatrix4(shoe)),travel-b.stop)
        assert.ok(at(vec(cup).applyMatrix4(shoe))-at(nut)>.01)
        near(at(vec(b.pivot).applyMatrix4(screw))-at(b.pivot),travel)
        near(new Vector3(0,1,0).transformDirection(screw).y,Math.cos(2*Math.PI*travel/b.pitch))
      }
      rig.dispose()
      m.dispose()
    }
  })

  test(kind+' locks at the brake stop, releases and resets from a nonzero pose', () => {
    const drive=kind==='lineShaft'?'wheel':'lift'
    const m=buildStructure(kind,axis(length),{brake:true,...(drive==='lift'?{lift:1.75}:{wheelAngle:13})})
    const rig=createMotionRig(m), b=m.plan[kind].brake
    assert.deepEqual(rig.channels.map(c=>c.id),[drive,'brake'])
    const rest=describePlacement(m.plan)
    assert.deepEqual(rig.describe(),rest)
    assert.throws(()=>rig.set({[drive]:0}),/brake/)
    const held = Object.create({brake:0})
    held[drive]=0
    assert.throws(()=>rig.set(held),/brake/)
    assert.throws(()=>rig.set({brake:0,[drive]:1e6}),/stay/)
    assert.throws(()=>rig.set({brake:0,shaft:1}),/channel/)
    assert.throws(()=>rig.set({brake:NaN}),/finite/)
    assert.deepEqual(rig.describe(),rest)
    rig.set({brake:0,[drive]:0})
    const open=rig.describe(undefined,()=>false)[kind]
    near(vec(b.pivot).distanceTo(open.brake.pivot),b.stop)
    rig.set({brake:b.stop*.25})
    const screw=rig.group.getObjectByName('brake-screw')
    const moved=rig.describe(undefined,()=>false)[kind]
    near(vec(b.pivot).applyMatrix4(screw.matrix).distanceTo(moved.brake.pivot),0)
    near(vec({x:0,y:1,z:0}).transformDirection(screw.matrix).y,-1)
    rig.reset()
    assert.deepEqual(rig.describe(),rest)
    rig.dispose()
    assert.throws(()=>rig.set({brake:0}),/disposed/)
    assert.ok(motionName(m))
    assert.ok(motionRecipe(m).command.includes(drive))
    const preview=motionFor(m)
    for (const t of [0,.03,.35,.517,.815,.971,1]) preview.setProgress(t)
    assert.deepEqual(preview.describe(),rest)
    preview.dispose()
    m.dispose()
  })
}

for(const [kind,length] of hoists) for(const detail of levels)
test(kind+' '+detail+' keeps the line, tangents and hook together over the complete stroke',()=>{
  const m=buildStructure(kind,axis(length),{lift:1.723,detail})
  const h=m.plan[kind], rig=createMotionRig(m)
  const line=rig.group.getObjectByName('line').children[0]
  const source=m.group.getObjectByName('rope').geometry.attributes.position
  const rest=source.array.slice(), {position:p}=line.geometry.attributes
  const r=h.rope, turns=h.line.coilSteps, sides=h.line.sides, axisV=vec(h.drum.axis)
  const hook=rig.group.getObjectByName('lift'), windlass=rig.group.getObjectByName('windlass')
  const former=vec(h.hook), centre=new Vector3(), vertex=new Vector3()
  const casing=m.plan.parts.filter(part=>h.hookIds.includes(part.id))
  assert.equal(p.count,(sides+1)*r.path.length)
  const part = role => m.plan.parts.find(p=>p.role===role)
  near(m.plan.parts.find(q=>q.id===h.line.id).length,r.length)
  near(distance(m,part(h.lower?'hook-bar':'rope-ferrule').id,part('hook-swivel').from),0,.00001)
  if (h.lower) {
    const ferrule = part('standing-ferrule')
    near(distance(m,part('standing-pin').id,ferrule.to),0,.00001)
    near(vec(ferrule.from).distanceTo(h.tie),0)
  }
  assert.ok(h.line.pitch>r.diameter)
  for(let i=0;i<=96;i++) {
    const lift=h.maxLift*i/96
    rig.set({lift})
    const q=rig.describe(undefined,()=>false)[kind], a=q.rope
    near(vec(h.hook).applyMatrix4(hook.matrix).distanceTo(q.hook),0)
    near(q.hook.y-former.y,lift-h.lift)
    near(vec(r.ends[0]).applyMatrix4(windlass.matrix).distanceTo(a.ends[0]),0)
    near(a.length,r.length,1e-10)
    near(a.wound+a.fleet+a.run+a.wrap+a.fall+a.standing,a.length)
    near(a.wound+a.fleet-r.wound-r.fleet,r.purchase*(lift-h.lift))
    near(q.head.angle*Math.PI/180*q.head.radius,lift*r.purchase)
    near(q.heel.angle,q.head.angle)
    const lead = vec(a.path[turns+1]).sub(a.tangent)
    near(lead.dot(axisV)/lead.y,a.pitch/(2*Math.PI*q.drum.radius))
    const entry = a.path.findIndex((p,j)=>j>turns && Math.abs(p.y-q.heel.pivot.y)<1e-8)
    near(vec(a.path[entry-1]).sub(a.path[entry]).dot(axisV),0)
    near(vec(a.path[entry]).distanceTo(q.heel.pivot),q.heel.radius)
    if(q.lower) {
      near(q.lower.angle*Math.PI/180*q.lower.radius,lift)
      near(vec(q.tie).distanceTo(a.ends[1]),0)
      assert.ok(a.standing>q.lower.radius+.15)
    }
    for (const part of casing) {
      const y=part.bounds.min.y+lift-h.lift
      assert.ok(y>.04,'hook clears the landing')
    }
    assert.ok(q.block.y+(q.lower?.radius??0)+.12 < q.head.pivot.y)
    assert.ok(a.fall>.4)
    // Recover every centre from the live vertex rings. The final seam
    // vertex of each ring repeats its first vertex and is excluded.
    const last=new Vector3()
    let length=0
    for(let j=0;j<a.path.length;j++) {
      centre.set(0,0,0)
      for(let k=0;k<sides;k++)centre.add(vertex.fromBufferAttribute(p,j*(sides+1)+k))
      centre.multiplyScalar(1/sides).add(line.position)
      near(centre.distanceTo(a.path[j]),0,.000002)
      if(j<=turns) {
        const d=vec(centre).sub(q.drum.pivot)
        assert.ok(Math.abs(d.dot(axisV))<.307-r.diameter/2)
        assert.ok(d.cross(axisV).length()>q.drum.radius-1e-6)
      }
      if(j)length+=last.distanceTo(centre)
      last.copy(centre)
    }
    near(length,r.length,.000002)
  }
  assert.deepEqual(source.array,rest)
  rig.reset()
  assert.deepEqual(p.array,rest)
  rig.dispose()
  m.dispose()
})

test('a drop below the loft cannot pay out more than one layer on the windlass', () => {
  const m=buildStructure('houseHoist',axis(6.9),{lift:0},x=>x>2 ? -50 : 0)
  const rig=createMotionRig(m), h=m.plan.houseHoist
  assert.ok(h.lowY > -50 && h.lowY < -5)
  for(const lift of [0,h.maxLift/2,h.maxLift]) {
    rig.set({lift})
    const {rope,drum,line}=rig.describe().houseHoist
    near(rope.length,h.rope.length)
    for (const point of rope.path.slice(0,line.coilSteps+1))
      assert.ok(Math.abs(vec(point).sub(drum.pivot).dot(drum.axis))+rope.diameter/2<.307)
  }
  rig.dispose()
  m.dispose()
})

test('the entire treadwheel sweep clears the fixed frame',()=>{
  const m=buildStructure('treadwheelCrane',axis(6.4)), h=m.plan.treadwheelCrane
  const {pivot:c,radius:r}=h.wheel
  const boards=m.plan.parts.filter(p=>p.role==='tread')
  assert.equal(boards.length,h.wheel.treads)
  const lo=Math.min(...boards.map(p=>p.bounds.min.z)), hi=Math.max(...boards.map(p=>p.bounds.max.z))
  for(const p of m.plan.parts) {
    if(h.drum.partIds.includes(p.id))continue
    const {min,max}=p.bounds
    if(min.z>=hi||max.z<=lo)continue
    const delta=k=>Math.max(0,c[k]-max[k],min[k]-c[k])
    assert.ok(Math.hypot(delta('x'),delta('y'))>r+.013,p.id)
  }
  m.dispose()
})
