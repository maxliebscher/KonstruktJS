import test from 'node:test'
import assert from 'node:assert/strict'
import { distance } from './machine-geometry.js'
import { Box3, Matrix4, Ray, Vector2, Vector3 } from 'three'
import { axisLimits, buildStructure, describePlacement, prepareStructure } from 'konstruktjs'
import { axis, checkSolids, near, vec } from './river-geometry.js'

const examples = [['fallenCapital',6], ['columnDrum',5.8], ['columnDrum',5.8,{pose:'fallen'}],
  ['entablature',8.4], ['archSpringer',5.4]]
const alike = (a,b) => a.length===b.length && a.every((v,i)=>v===b[i])
const levels = ['full','medium','low']
const ground = (x,z) => 16.4 + (x-32007)*.063 + (z+451)*.021 + .014*Math.cos(x+z)

for (const [kind,length,options={}] of examples) test([kind,options.pose].filter(Boolean).join(' ')+' bears on the site and accepts level timber', () => {
  const path = axis(length).map(({x})=>({x:32007+.8*x,z:-451-.6*x}))
  let base, previous = Infinity
  for (const detail of levels) {
    const m = buildStructure(kind, path, {...options, detail, reuse:'leanTo'}, ground)
    const { fragment, footings, parts, surfaces } = m.plan
    checkSolids(m)
    assert.ok(m.stats.triangles < previous)
    previous = m.stats.triangles
    assert.ok(m.stats.batches <= 3)
    assert.equal(fragment.blocks.length, kind === 'entablature' ? 2 : 1)
    assert.deepEqual(new Set(fragment.breaks.map(p=>p.age)), new Set(['old','fresh']))
    for (const b of fragment.blocks) {
      assert.ok(b.contacts.length > 0)
      for (const {id,position,toe,embed} of b.contacts) {
        near(ground(position.x,position.z),position.y)
        near(toe.y+embed,position.y)
        assert.ok(embed > 0 && distance(m,id,toe)<.00001, id+' is seated')
        assert.ok(footings.some(p=>p.id === id && p.embed === embed))
      }
    }
    for (const {id,position} of footings.filter(p => p.id.startsWith('platform-post'))) {
      near(position.y,ground(position.x,position.z))
      assert.ok(parts.find(p=>p.id===id).bounds.min.y < position.y)
    }
    assert.equal(fragment.sockets.length, 2)
    for (const socket of fragment.sockets) {
      for (const [i,p] of socket.mouth.entries()) {
        const d = vec(socket.bed[i]).sub(p)
        near(d.length(),socket.depth)
        near(d.normalize().dot(socket.direction),1)
        near(distance(m,socket.id,p),0,.00001)
        near(distance(m,socket.id,socket.bed[i]),0,.00001)
      }
    }
    assert.ok(fragment.holes.some(h=>h.kind==='clamp' && h.mouth.length===12))
    assert.ok(fragment.holes.some(h=>h.kind==='dowel'))
    for (const p of parts.filter(p=>/knee|socket-beam|shelter-plate|rafter|roof-board|roof-batten|platform-board/.test(p.role)))
      assert.equal(fragment.bearings.filter(b=>b.id===p.id).length,2,p.id)
    for (const {id,supportId,position} of fragment.bearings) {
      for (const name of [id,supportId]) assert.ok(distance(m,name,position)<.00001, name+' at '+id+' / '+supportId)
    }
    const deck = surfaces[0].points
    for (const p of deck) near(p.y,deck[0].y)
    base ??= fragment
    assert.deepEqual(fragment,base)
    m.dispose()
  }
})

test('the dentils share a dressed bearing along both halves of the broken cornice', () => {
  for (const detail of levels) {
    const m=buildStructure('entablature',axis(8.4),{detail})
    const parts=m.plan.parts.filter(p=>p.role==='dentil')
    const members=m.plan.parts.filter(p=>p.role==='entablature')
    assert.ok(parts.length>18)
    for (const p of parts) {
      const centre={...p.center,z:p.bounds.min.z}
      const support=members.find(q=>q.bounds.min.x<=centre.x && q.bounds.max.x>=centre.x &&
        distance(m,q.id,centre)<.00001)
      assert.ok(support,p.id+' reaches the frieze')
    }
    m.dispose()
  }
})

test('the platform clears both lifting bosses on the shortest frieze', () => {
  for (const seed of [1,11,71,244]) {
    const m = buildStructure('entablature', axis(axisLimits('entablature')[0]), {seed,reuse:'platform'})
    const boards = m.plan.parts.filter(p => p.role==='platform-board')
    const [left,right] = m.plan.parts.filter(p => p.role==='lifting-boss')
    for (const {bounds} of boards) {
      assert.ok(bounds.min.x > left.bounds.max.x + .03)
      assert.ok(bounds.max.x < right.bounds.min.x - .03)
    }
    m.dispose()
  }
})

test('the tilted capital keeps two carved leaf courses, turned tips and a six metre silhouette', () => {
  for (const [i,length] of [5,6,7].entries()) {
    const m = buildStructure('fallenCapital',axis(length),{tilt:[55,65,74][i],seed:[3,71,134][i],detail:levels[i]})
    const {parts,fragment} = m.plan
    near(m.bounds.max.y,length,.014)
    assert.ok(m.bounds.min.y<-.3)
    assert.equal(m.stats.batches,1)
    const count = role => parts.filter(p=>p.role===role).length
    assert.equal(count('corner-volute'),4)
    assert.equal(count('helix'),8)
    for (const row of [0,1]) {
      const leaves = parts.filter(p=>p.role==='acanthus' && p.row===row)
      assert.equal(leaves.length,8)
      for (const leaf of leaves) assert.ok(leaf.triangleCount>240 && leaf.lobes === 11)
    }
    const hits = fragment.blocks[0].contacts
    assert.ok(hits.some(p=>p.id==='abacus-0'))
    assert.ok(hits.some(p=>p.id==='broken-neck-0'))
    m.dispose()
  }
})

test('no crest of a leaf rises above the surveyed height at the steepest tilt', () => {
  for (const seed of [5,27,42,71]) {
    const m = buildStructure('fallenCapital',axis(7),{tilt:74,seed,detail:'low'})
    for (const p of m.plan.parts) assert.ok(p.bounds.max.y<7.001,p.id+' with seed '+seed)
    m.dispose()
  }
})

const ray=new Ray(), hit=new Vector3()
function crosses({points}, {points:tri}) {
  for(let i=0;i<3;i++) {
    const a=points[i], b=points[(i+1)%3]
    ray.origin.copy(a)
    ray.direction.subVectors(b,a)
    if(ray.intersectTriangle(...tri,false,hit)) {
      const t=hit.distanceToSquared(a)/ray.direction.lengthSq()
      if(t>1e-5 && t<1-1e-5)return true
    }
  }
  return false
}
function facets(m,part) {
  const g=m.group.children[0].geometry, tris=[]
  for(let j=0;j<part.triangleCount;j++) {
    const points=[0,1,2].map(k=>new Vector3().fromBufferAttribute(g.attributes.position,
      g.index.getX((part.triangleStart+j)*3+k)))
    tris.push({points,keys:points.map(v=>v.toArray().join(',')),box:new Box3().setFromPoints(points)})
  }
  return tris.sort((a,b)=>a.box.min.x-b.box.min.x)
}
const leavesOf=m=>m.plan.parts.filter(p=>p.role==='acanthus')

test('each leaf is one closed carving, pierced by ten eyes and clear of itself and its neighbours',()=>{
  for(const detail of levels) {
    const m=buildStructure('fallenCapital',axis(6),{detail}), carved=[]
    for(const part of leavesOf(m)) {
      const edges=new Set(), corners=new Set(), tris=facets(m,part)
      for(const {keys} of tris)for(const [i,a] of keys.entries()) {
        const b=keys[(i+1)%3]
        corners.add(a)
        if(!edges.delete(b+'/'+a))edges.add(a+'/'+b)
      }
      assert.equal(edges.size,0,part.id+' is a closed carving')
      // A closed surface with n triangles has 3n/2 edges. Each bore
      // through both faces lowers the Euler characteristic by two.
      const bores=1-(corners.size-tris.length/2)/2
      assert.ok(part.crushed?bores>=3&&bores<=10:bores===10,part.id+' has '+bores+' eyes')
      for(let i=0;i<tris.length;i++)for(let j=i+1;j<tris.length;j++) {
        const a=tris[i], b=tris[j]
        if(b.box.min.x>a.box.max.x)break
        if(!a.box.intersectsBox(b.box)||a.keys.some(k=>b.keys.includes(k)))continue
        assert.ok(!crosses(a,b)&&!crosses(b,a),part.id)
      }
      carved.push({part,tris,box:tris.reduce((box,t)=>box.union(t.box),new Box3())})
    }
    for(const [i,a] of carved.entries())for(const b of carved.slice(i+1)) {
      if(!a.box.intersectsBox(b.box))continue
      const near=b.tris.filter(t=>t.box.intersectsBox(a.box))
      for(const t of a.tris)if(t.box.intersectsBox(b.box))for(const u of near) {
        if(u.box.min.x>t.box.max.x)break
        assert.ok(!t.box.intersectsBox(u.box)||!crosses(t,u)&&!crosses(u,t),a.part.id+' / '+b.part.id)
      }
    }
    m.dispose()
  }
})

test('the tips stand free, two or three are lost and the lowest are crushed at the ground',()=>{
  for(const seed of [3,71,134]) {
    let first
    for(const detail of levels) {
      const m=buildStructure('fallenCapital',axis(6),{seed,detail}), {breaks,blocks}=m.plan.fragment
      const leaves=leavesOf(m), crushed=leaves.filter(p=>p.crushed), lost=leaves.filter(p=>p.broken&&!p.crushed)
      assert.ok(lost.length===2||lost.length===3)
      assert.ok(crushed.length>=3&&crushed.length<=8)
      for(const p of crushed)assert.ok(p.bounds.min.y<.2,p.id+' reaches the ground')
      for(const p of [...lost,...crushed]) {
        const scar=breaks.find(b=>b.id===p.id)
        assert.equal(scar.age,p.crushed?'old':'fresh')
        near(distance(m,p.id,scar.position),0,.06)
      }
      const state=leaves.map(p=>Number(p.broken)+Number(p.crushed)).join('')
      first??=state
      assert.equal(state,first)
      const y=vec(blocks[0].axis), toe=new Vector3(), scale=m.plan.parts.find(p=>p.role==='bell')
      const radius=p=>toe.copy(p).sub(blocks[0].origin).addScaledVector(y,-toe.dot(y)).length()
      const widest=p=>facets(m,p).reduce((r,t)=>Math.max(r,...t.points.map(radius)),0)
      const bell=widest(scale)
      for(const p of leaves.filter(p=>!p.broken))assert.ok(widest(p)>1.25*bell,p.id+' stands clear of the bell')
      m.dispose()
    }
  }
})

test('the metric stone grain retains its scale around the carved returns', () => {
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  const u = new Vector2(), v = new Vector2(), w = new Vector2()
  for (const detail of levels) {
    const m = buildStructure('fallenCapital', axis(6), { detail })
    const {index, attributes:{position,uv}} = m.group.children[0].geometry
    for (let i=0; i<index.count; i+=3) {
      const first=index.getX(i), second=index.getX(i+1), third=index.getX(i+2)
      a.fromBufferAttribute(position,first)
      b.fromBufferAttribute(position,second).sub(a)
      c.fromBufferAttribute(position,third).sub(a)
      u.fromBufferAttribute(uv,first)
      v.fromBufferAttribute(uv,second).sub(u)
      w.fromBufferAttribute(uv,third).sub(u)
      const area = b.cross(c).length()
      // The largest of three orthogonal projections covers at least 1/√3
      // of the area. Allow for the shortest edges in the Float32 mesh.
      const projected = Math.abs(v.cross(w))
      assert.ok(projected >= .57 * area - 1e-7 && projected <= area * 1.01 + 1e-7)
    }
    m.dispose()
  }
})

test('a dressed seat can be left empty or fitted, and a different seed changes the spalls', () => {
  const build = (seed,reuse) => buildStructure('columnDrum',axis(6),{seed,reuse,pose:'fallen',detail:'low'})
  const m = build(19,'sockets'), same=build(19,'sockets'), other=build(71,'sockets'), deck=build(19,'platform')
  const positions = model => model.group.children[0].geometry.attributes.position.array
  assert.ok(alike(positions(m),positions(same)))
  assert.ok(!alike(positions(m),positions(other)))
  assert.deepEqual(deck.plan.fragment.sockets,m.plan.fragment.sockets)
  assert.ok(alike(positions(m),positions(deck)))
  assert.equal(m.plan.surfaces.length,0)
  assert.equal(deck.plan.surfaces.length,1)
  assert.equal(deck.plan.parts.some(p=>p.role==='shelter-post'),false)
  for(const model of [m,same,other,deck])model.dispose()
})

test('all three levels share the surveyed contact, bearing and socket coordinates on instances', () => {
  const matrix = new Matrix4().makeRotationY(.621).setPosition(14,32,-53)
  for (const [kind,length,options] of examples) {
    let calls=0
    const t = prepareStructure(kind,axis(length),{...options,reuse:'platform'},
      {heightAt(x,z){calls++;return .023*x+.02*z}})
    const frozen=calls
    for(const detail of levels) {
      const batch = t.instantiate([{id:'first',matrix:new Matrix4()},{id:'second',matrix}],detail)
      assert.ok(batch.group.children.every(o=>o.isInstancedMesh&&o.count===2))
      const local=batch.plan.fragment, world=batch.describe(1,()=>false).fragment
      assert.equal(calls,frozen)
      assert.deepEqual(world,describePlacement(batch.plan,matrix).fragment)
      near(vec(local.blocks[0].contacts[0].toe).applyMatrix4(matrix).distanceTo(world.blocks[0].contacts[0].toe),0)
      near(vec(local.sockets[0].direction).transformDirection(matrix).distanceTo(world.sockets[0].direction),0)
      near(vec(local.bearings[0].position).applyMatrix4(matrix).distanceTo(world.bearings[0].position),0)
      batch.dispose()
    }
    t.dispose()
  }
})

test('the seed repeats each stone cut and machine frame at distance', () => {
  for (const [kind,length,options] of [...examples,['treadwheelCrane',7.6],['lineShaft',9.6],['houseHoist',6.9]]) {
    const build = seed => buildStructure(kind,axis(length),{...options,detail:'low',seed})
    const a=build(62), same=build(62), other=build(301)
    const points = m => m.group.children.map(o=>o.geometry.attributes.position.array)
    assert.ok(points(a).every((p,i)=>alike(p,points(same)[i])),kind)
    assert.ok(points(a).some((p,i)=>!alike(p,points(other)[i])),kind)
    for (const m of [a,same,other]) m.dispose()
  }
})

test('fragment options and detail selectors reject unsupported surveys', () => {
  for(const [kind] of examples) {
    const [min,max]=axisLimits(kind)
    assert.throws(()=>buildStructure(kind,axis(min-.1)),/axis/)
    assert.throws(()=>buildStructure(kind,axis(max+.1)),/axis/)
    assert.throws(()=>buildStructure(kind,axis(min),{reuse:'shed'}),/leanTo/)
    assert.throws(()=>buildStructure(kind,axis(min),{detail:'extra'}),/detail/)
  }
  assert.throws(()=>buildStructure('fallenCapital',axis(6),{tilt:75}),/tilt/)
  assert.throws(()=>buildStructure('columnDrum',axis(6),{pose:'floating'}),/standing/)
  assert.throws(()=>buildStructure('shipMill',axis(13),{detail:'medium'}),/detail/)
})
