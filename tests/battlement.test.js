import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Color, Matrix4, Raycaster, Vector3 } from 'three'
import { buildStructure, createAssemblyRig, prepareStructure } from '../src/index.js'

const base={parapet:'battlement',niches:'none',buttresses:false,finish:'rubble',width:.7,height:2.2,railingHeight:1,railBay:2.2,gapWidth:.6}
const line=[{x:0,z:0},{x:12,z:0}]
const gap=(a,b)=>Math.hypot(b.from.x-a.to.x,b.from.z-a.to.z)

test('merlons and gaps follow the requested sizes on level ground',()=>{
  for(const detail of ['low','full']){
    const model=buildStructure('vineyardWall',line,{...base,detail})
    const {merlons,crowns}=model.plan
    assert.equal(merlons.length,6)
    assert.ok(Math.abs(merlons[0].from.x)<1e-6&&Math.abs(merlons.at(-1).to.x-12)<1e-6)
    for(let i=1;i<merlons.length;i++)assert.ok(Math.abs(gap(merlons[i-1],merlons[i])-.6)<1e-6)
    // The survey of the wall still ends at its own coping.
    assert.ok(crowns.every(c=>Math.abs(c.from.y-2.2)<1e-6))
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
    for(let x=.05;x<12;x+=.1){
      if(merlons.some(m=>Math.min(Math.abs(m.from.x-x),Math.abs(m.to.x-x))<.03))continue
      ray.ray.origin.set(x,9,0)
      const on=merlons.some(m=>x>m.from.x&&x<m.to.x),hit=ray.intersectObject(model.group)[0]
      assert.ok(hit&&Math.abs(hit.point.y-(on?3.2:2.2))<.03,detail+' at '+x)
    }
    assert.equal(model.stats.batches,1)
    model.dispose()
  }
})

test('steps on a slope close with a merlon and every bay keeps an opening',()=>{
  const {plan}=buildStructure('vineyardWall',line,{...base,detail:'low'},x=>x*.12)
  assert.ok(new Set(plan.crowns.map(c=>c.from.y)).size>2)
  for(const c of plan.crowns)assert.ok(plan.merlons.some(m=>m.from.y===c.from.y))
  for(let i=1;i<plan.merlons.length;i++){
    const a=plan.merlons[i-1],b=plan.merlons[i],d=gap(a,b)
    assert.ok(Math.abs(d-(a.from.y===b.from.y?.6:0))<1e-6)
  }
  assert.ok(plan.merlons.every(m=>Math.abs(m.topY-m.from.y-1)<1e-9))
})

test('merlons follow curves and a level enclosure keeps one gap per merlon',()=>{
  const court=[{x:0,z:0},{x:9,z:0},{x:9,z:9},{x:0,z:9},{x:0,z:0}]
  for(const points of [[{x:-6,z:0},{x:0,z:-2.4},{x:6,z:0}],court]){
    const {plan}=buildStructure('vineyardWall',points,{...base,detail:'low'})
    const n=plan.merlons.length
    assert.ok(n>4)
    for(let i=plan.closed?0:1;i<n;i++)assert.ok(Math.abs(gap(plan.merlons.at(i-1),plan.merlons[i])-.6)<.02)
    for(const m of plan.merlons){
      const width=Math.hypot(m.to.x-m.from.x,m.to.z-m.from.z)
      assert.ok(width>1.2&&width<2)
    }
  }
})

test('merlons are placed after the coping, move with an instance and reject narrow bays',()=>{
  const model=buildStructure('vineyardWall',line,{...base,detail:'low'}),rig=createAssemblyRig(model)
  rig.setProgress(1)
  assert.equal(rig.placed,model.stats.members)
  rig.dispose();model.dispose()
  const wall=prepareStructure('vineyardWall',line,base)
  const placed=wall.instantiate([{id:'a',matrix:new Matrix4().makeRotationY(Math.PI/2).setPosition(3,2,1)}],'low').describe(0)
  assert.ok(Math.abs(placed.merlons[0].from.y-4.2)<1e-6&&Math.abs(placed.merlons[0].topY-5.2)<1e-6)
  assert.ok(Math.abs(placed.merlons.at(-1).to.z+11)<1e-6)
  wall.dispose()
  assert.throws(()=>buildStructure('vineyardWall',line,{...base,railBay:1.2,gapWidth:1}),/merlon/)
  assert.throws(()=>buildStructure('vineyardWall',line,{...base,gapWidth:NaN}),TypeError)
})

test('plain merlons end in wall stones at the same height',()=>{
  for(const detail of ['low','full']){
    const capped=buildStructure('vineyardWall',line,{...base,detail})
    const plain=buildStructure('vineyardWall',line,{...base,detail,merlonCap:'none'})
    assert.ok(capped.plan.parts.some(p=>p.role==='merlon-cap'))
    assert.ok(!plain.plan.parts.some(p=>p.role==='merlon-cap'))
    assert.deepEqual(plain.plan.merlons,capped.plan.merlons)
    const top=Math.max(...plain.plan.parts.filter(p=>p.role==='merlon-stone').map(p=>p.topY))
    assert.ok(Math.abs(top-3.2)<1e-6)
    const ray=new Raycaster(new Vector3(plain.plan.merlons[1].from.x+.5,9,0),new Vector3(0,-1,0))
    assert.ok(Math.abs(ray.intersectObject(plain.group)[0].point.y-3.2)<.03)
    capped.dispose();plain.dispose()
  }
  assert.throws(()=>buildStructure('vineyardWall',line,{...base,merlonCap:'round'}),RangeError)
})

test('host pigments recolor stones and trim without moving them',()=>{
  const plain=buildStructure('vineyardWall',line,{...base,niches:'single',buttresses:true,detail:'low'})
  const input={...base,niches:'single',buttresses:true,detail:'low',stoneColors:[0xff0000],trimColors:[new Color(0x0000ff)]}
  const model=buildStructure('vineyardWall',line,input)
  const at=(m,name)=>m.group.children[0].geometry.attributes[name].array
  assert.deepEqual(at(model,'position'),at(plain,'position'))
  const color=at(model,'color')
  const trim=/coping|cap|jamb|impost|voussoir|keystone|sill|moulding/
  for(const part of model.plan.parts){
    const i=part.triangleStart*9
    assert.equal(color[i]>color[i+2],!trim.test(part.role),part.role)
  }
  for(const stoneColors of [[],'red',[-1],[.5],['#fff']])
    assert.throws(()=>buildStructure('vineyardWall',line,{...base,stoneColors}))
})
