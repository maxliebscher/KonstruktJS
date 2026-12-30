import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { buildStructure, createMotionRig } from 'konstruktjs'
import { modelOptions, example, terrain } from '../demo/catalog.js'
import { millRace } from '../demo/mill-race.js'
import { motionFor } from '../demo/motion.js'
import { cap } from './machine-geometry.js'
import { near, vec } from './river-geometry.js'

function workshop(detail,angle,waterLevel,slope) {
  const r=example('lineShaft')
  r.points=r.points.map(({x})=>({x:4+x*Math.cos(angle),z:2+x*Math.sin(angle)}))
  Object.assign(r.options,{waterLevel,detail})
  const ground=terrain(slope,r.kind,r.points,r.options)
  const model=buildStructure(r.kind,r.points,modelOptions(r),ground)
  return {model,ground,race:millRace(model,ground)}
}

test('the studio race ends inside the banks on a turned and sloping plot',()=>{
  for(const [angle,level,slope] of [[0,0,0],[.887,.05,18],[Math.PI,-.05,-14],[4.29,.05,-14]]){
    const {model,ground,race}=workshop('medium',angle,level,slope)
    const {geometry,position,material}=race.mesh
    const {pivot,dip,width}=model.plan.lineShaft.wheel
    near(position.y,level)
    assert.ok(ground(pivot.x,pivot.z)<level-dip)
    const plot=model.bounds.clone().expandByVector(new Vector3(.825,0,1.03))
    const {position:p,course,shore}=geometry.attributes
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)
      assert.ok(Math.abs(course.getY(i))<width/2+.35)
      assert.ok(x>plot.min.x&&x<plot.max.x&&z>plot.min.z&&z<plot.max.z)
      const edge=course.getX(i)===0||course.getX(i)===course.getX(p.count-1)||
        Math.abs(course.getY(i))===Math.abs(course.getY(0))
      if(edge)assert.ok(ground(x,z)>level+.03,'each free edge is buried')
      assert.ok(shore.getX(i)>.22,'no white fringe along the banks')
    }
    const box=new Box3().setFromObject(race.lining)
    assert.ok(plot.containsBox(box.clone().setFromPoints([box.min,box.max].map(p=>p.clone().setY(level)))))
    const released=new Map()
    for(const obj of [geometry,material,race.mesh.children[0],...race.lining.children.map(m=>m.geometry)]){
      released.set(obj,0)
      obj.addEventListener('dispose',()=>released.set(obj,released.get(obj)+1))
    }
    race.dispose()
    assert.ok([...released.values()].every(n=>n===1))
    model.dispose()
  }
})

test('a close lens limits drop size and a distant view keeps only the paddle wash',()=>{
  const {model,race}=workshop('medium',0,.05,0)
  const {wheel:{pivot},waterY}=model.plan.lineShaft
  const spray=race.mesh.children[0], impacts=race.mesh.material.uniforms.uImpacts.value
  const camera=new PerspectiveCamera(45,1.6,.05,160)
  camera.position.set(pivot.x-1,waterY+.5,pivot.z+1.6)
  race.setTime(0,undefined,camera,1500)
  const wash=impacts.slice(), close=spray.count
  assert.ok(close>0)
  const p=new Vector3()
  for(let i=0;i<close;i++){
    const m=spray.instanceMatrix.array
    const radius=p.fromArray(m,16*i).length()
    const d=p.fromArray(m,16*i+12).add(race.mesh.position).distanceTo(camera.position)
    assert.ok(radius<.0018*d)
  }
  camera.position.x-=90
  race.setTime(0,undefined,camera,560)
  assert.equal(spray.count,0)
  assert.deepEqual(impacts,wash)
  race.dispose()
  model.dispose()
})

test('a seek recovers the launch positions of airborne droplets',()=>{
  const {model,race}=workshop('medium',-.76,.03,-9)
  const motion=motionFor(model),spray=race.mesh.children[0]
  function frame(t){
    const time=t*motion.duration
    motion.setProgress(t)
    const {wheel,brake}=motion.driveAt(time,{})
    near(wheel,motion.channels[0].value)
    near(brake,motion.channels[1].value)
    race.setTime(time,motion)
    return spray.instanceMatrix.array.slice(0,16*spray.count)
  }
  const moving=frame(.463)
  assert.ok(moving.length>0)
  race.setTime(.463*motion.duration,{channels:motion.channels})
  assert.notDeepEqual(spray.instanceMatrix.array.slice(0,16*spray.count),moving)
  for(const t of [.788,.026,.419,1,0])frame(t)
  assert.deepEqual(frame(.463),moving)
  motion.dispose()
  race.dispose()
  model.dispose()
})

// Independently slice each posed float at the gauge, using the actual
// corners of its end grain. Check the foam and the airborne drops.
for(const detail of ['full','medium','low'])test(detail+' paddle spray follows the float through a turn',()=>{
  const {model,race}=workshop(detail,.562,.037,8)
  const {wheel,waterY,brake}=model.plan.lineShaft
  const rig=createMotionRig(model),floats=model.plan.parts.filter(p=>p.role==='wheel-paddle').map(p=>cap(model,p))
  const matrix=rig.group.getObjectByName('wheel').matrix
  const spray=race.mesh.children[0],hits=race.mesh.material.uniforms.uImpacts.value
  const flow=new Vector3(wheel.axis.z,0,-wheel.axis.x)
  const p=new Vector3(),across=vec(wheel.axis)
  let peak=0
  for(let a=0;a<=360;a++){
    rig.set({wheel:a})
    race.setTime(a/30,rig)
    const sites=[]
    for(const face of floats){
      const section=face.map(v=>vec(v).applyMatrix4(matrix))
      for(const v of section)if(v.y<=waterY)for(const w of section)if(w.y>waterY){
        p.lerpVectors(v,w,(waterY-v.y)/(w.y-v.y))
        sites.push(p.sub(wheel.pivot).dot(flow))
      }
    }
    const distance=point=>Math.min(...sites.map(t=>Math.abs(point.dot(flow)-t)))
    let count=0
    for(let i=0;i<hits.length;i+=4)if(hits[i+3]>0){
      p.set(hits[i],waterY,hits[i+1]).sub(wheel.pivot)
      assert.ok(distance(p)<.026&&Math.abs(p.dot(across))<wheel.width/2)
      count++
    }
    assert.ok(count>=5&&count<=15)
    peak=Math.max(peak,spray.count)
    for(let i=0;i<spray.count;i++){
      p.fromArray(spray.instanceMatrix.array,16*i+12)
      assert.ok(p.y>=0&&p.y<.24)
      p.sub(wheel.pivot)
      assert.ok(distance(p)<.45&&Math.abs(p.dot(across))<wheel.width/2+.19)
    }
  }
  assert.ok(peak>0)
  rig.set({brake:brake.stop})
  race.setTime(12,rig)
  assert.equal(spray.count,0)
  race.setTime(0)
  assert.ok(spray.count>0)
  rig.dispose()
  race.dispose()
  model.dispose()
})
