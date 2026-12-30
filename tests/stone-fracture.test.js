import test from 'node:test'
import assert from 'node:assert/strict'
import { Ray, Vector3 } from 'three'
import { buildStructure, createFinishes } from 'konstruktjs'
import { distance } from './machine-geometry.js'
import { axis, near, vec } from './river-geometry.js'

const levels=['full','medium','low']
function triangles(model,part,visit) {
  const mesh=model.group.getObjectByName(part.material), g=mesh.geometry
  const p=[new Vector3(),new Vector3(),new Vector3()]
  for(let i=part.triangleStart;i<part.triangleStart+part.triangleCount;i++){
    for(let j=0;j<3;j++)
      p[j].fromBufferAttribute(g.attributes.position,g.index.getX(3*i+j)).add(mesh.position)
    visit(...p)
  }
}

// Match actual oriented half-edges across separate UV and normal charts.
// This also catches a single long edge spanning two aligned mortises.
function closed(model,part) {
  const edges=new Map()
  const key=p=>p.toArray().map(x=>Math.round(x*1e5)).join(',')
  function edge(a,b) {
    const k=a+'/'+b, opposite=b+'/'+a
    edges.set(k,(edges.get(k)??0)+1)
    edges.set(opposite,(edges.get(opposite)??0)-1)
  }
  triangles(model,part,(a,b,c)=>{
    const x=key(a),y=key(b),z=key(c)
    edge(x,y);edge(y,z);edge(z,x)
  })
  assert.ok([...edges.values()].every(n=>!n),part.id+' has a continuous seam')
}

test('the crests and hollows of all 24 flutes meet the chipped bed at full depth',()=>{
  for(const detail of levels){
    const model=buildStructure('columnDrum',axis(6),{detail,reuse:'sockets'})
    const body=model.plan.parts.find(p=>p.role==='fluted-drum')
    closed(model,body)
    const rim=new Set(),top=body.bounds.max.y
    triangles(model,body,(...points)=>{
      for(const p of points){
        const angle=Math.atan2(p.x,p.z)*24/Math.PI, i=Math.round(angle)
        if(Math.abs(angle-i)>1e-5||p.y<top-.67)continue
        const radius=.981-(i%2?.081*.897**.68:0)
        if(Math.abs(Math.hypot(p.x,p.z)-3*radius)<1e-5)rim.add((i+48)%48)
      }
    })
    assert.equal(rim.size,48)
    const fresh=model.plan.fragment.breaks.find(b=>b.age==='fresh')
    assert.ok(top-fresh.position.y>.32)
    near(distance(model,body.id,fresh.position),0,.00001)
    model.dispose()
  }
})

test('the broken voussoir has local facets across the full radial section',()=>{
  const edge=new Vector3(), n=new Vector3()
  for(const detail of levels){
    const model=buildStructure('archSpringer',axis(5.4),{detail,reuse:'sockets',seed:1234567})
    const part=model.plan.parts.find(p=>p.role==='broken-voussoir')
    closed(model,part)
    closed(model,model.plan.parts.find(p=>p.role==='impost'))
    const centre=vec(model.plan.fragment.blocks[0].origin).add(new Vector3(4.132,2.657,0))
    let area=0,slivers=0
    triangles(model,part,(a,b,c)=>{
      const theta=Math.atan2(a.y-centre.y,centre.x-a.x)
      if(theta<.71)return
      n.subVectors(b,a).cross(edge.subVectors(c,a))
      const size=n.length()
      if(n.x*Math.sin(theta)+n.y*Math.cos(theta)<.4*size)return
      area+=size/2
      const length=Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))
      if(length*length>12*size||length>.63)slivers+=size/2
    })
    assert.ok(area>5)
    assert.ok(slivers<area*.01)
    model.dispose()
  }
})

test('both cut ends of the cornice are planar between local edge losses',()=>{
  for(const detail of levels){
    const model=buildStructure('entablature',axis(6),{detail,seed:71,reuse:'sockets'})
    for(const part of model.plan.parts.filter(p=>p.role==='entablature')){
      closed(model,part)
      let dressed=0
      triangles(model,part,(a,b,c)=>{
        if([a,b,c].every(p=>Math.abs(p.x)===3))
          dressed+=Math.abs((b.y-a.y)*(c.z-a.z)-(b.z-a.z)*(c.y-a.y))/2
      })
      assert.ok(dressed>5.6,'square end of '+part.id)
    }
    for(const seat of model.plan.fragment.sockets){
      const centre=seat.mouth.reduce((sum,p)=>sum.add(p),new Vector3()).multiplyScalar(.25)
      const ray=new Ray(centre.clone().addScaledVector(seat.direction,-.015),vec(seat.direction))
      const point=new Vector3()
      let first=Infinity
      triangles(model,model.plan.parts.find(p=>p.id===seat.id),(a,b,c)=>{
        if(ray.intersectTriangle(a,b,c,false,point))first=Math.min(first,point.distanceTo(centre))
      })
      near(first,seat.depth,1e-5)
    }
    model.dispose()
  }
})

test('the abacus seats the middle and both wings of its solid bearing rim',()=>{
  for(const [i,detail] of levels.entries()){
    const length=[5,6,7][i], tilt=[55,65,74][i]
    const m=buildStructure('fallenCapital',axis(length),{detail,tilt})
    const part=m.plan.parts.find(p=>p.role==='abacus'),block=m.plan.fragment.blocks[0]
    closed(m,part)
    closed(m,m.plan.parts.find(p=>p.role==='broken-neck'))
    let lo=Infinity,hi=-Infinity
    triangles(m,part,(...points)=>{
      for(const p of points){
        const d=p.sub(block.origin).dot(block.axis)
        lo=Math.min(lo,d);hi=Math.max(hi,d)
      }
    })
    assert.ok(hi-lo>.14*length)
    const toes=block.contacts.filter(p=>p.id===part.id).map(p=>p.toe)
    assert.ok(toes.some(p=>p.z<-2)&&toes.some(p=>p.z>2))
    const middle=toes.filter(p=>Math.abs(p.z)<.001)
    assert.ok(middle.length>=3&&middle.every(p=>p.y<0))
    for(const p of middle)near(distance(m,part.id,p),0,1e-5)
    m.dispose()
  }
})

test('the downhill abacus remains seated on a rotated crossfall',()=>{
  const path=axis(6).map(({x})=>({x:.8*x,z:.6*x}))
  const ground=(x,z)=>3.2-.14*(.8*x+.6*z)+.045*(.8*z-.6*x)
  let first
  for(const detail of levels){
    const model=buildStructure('fallenCapital',path,{detail,reuse:'platform'},ground)
    const contacts=model.plan.fragment.blocks[0].contacts
    const seat=contacts.filter(p=>p.role==='abacus')
    const transverse=seat.map(({toe})=>.8*toe.z-.6*toe.x)
    assert.ok(transverse.some(v=>v<-2)&&transverse.some(v=>v>2))
    assert.ok(transverse.filter(v=>Math.abs(v)<.001).length>=3)
    assert.ok(seat.every(p=>p.embed>.01))
    assert.ok(contacts.some(p=>p.id==='broken-neck-0'))
    first??=contacts
    assert.deepEqual(contacts,first)
    model.dispose()
  }
})

test('only ancient stone gets the fine grain and reduced relief',()=>{
  const finish=createFinishes({size:256})
  const a=buildStructure('columnDrum',axis(6),{detail:'low'})
  const b=buildStructure('lineShaft',axis(9.6),{detail:'low'})
  const rock=m=>finish.apply(m.group).getObjectByName('stone').material
  const limestone=rock(a),regular=rock(b)
  assert.notEqual(limestone.map,regular.map)
  assert.ok(limestone.bumpScale<regular.bumpScale)
  // Compare contrast after averaging 16 by 16 texel patches.
  function contrast({map:{image:{data,width}}}){
    const cells=new Float64Array(256)
    for(let i=0;i<width*width;i++)cells[(i%width>>4)+16*(i>>12)]+=data[4*i]/256
    const mean=cells.reduce((a,b)=>a+b)/cells.length
    return cells.reduce((s,v)=>s+(v-mean)**2,0)
  }
  assert.ok(contrast(limestone)<.1*contrast(regular))
  a.dispose()
  b.dispose()
  finish.dispose()
})
