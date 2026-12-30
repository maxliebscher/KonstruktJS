import * as T from 'three'
import { Assembly, up, vec } from '../src/crossings/geometry.js'
import { ashlar } from '../src/river/ashlar.js'
import { finish, timber, oak, heart } from '../src/river/parts.js'
import { box, frame, place } from '../src/workshop/mill-parts.js'
import { createCourseGeometry, createWaterSurface } from '../node_modules/wateryjs/src/water-surface.js'
import { createWaterSpray } from '../node_modules/wateryjs/src/spray.js'

// Read the paddle section once from its finished triangles. The float
// stands proud of its radial arm, so a ray to the outer radius alone
// would put the spray behind the board.
function paddleSection({plan,group}, wheel) {
  const part=plan.parts.find(p=>p.role==='wheel-paddle'&&p.paddle===0)
  const {geometry:g,position}=group.getObjectByName(part.material)
  const {axis,pivot}=wheel, turn=T.MathUtils.degToRad(wheel.angle)
  const c=Math.cos(turn),s=Math.sin(turn), p=new T.Vector3()
  let inner=Infinity,outer=-Infinity,low=Infinity,high=-Infinity
  for(let i=3*part.triangleStart;i<3*(part.triangleStart+part.triangleCount);i++){
    p.fromBufferAttribute(g.attributes.position,g.index.getX(i)).add(position).sub(pivot)
    const along=p.x*axis.z-p.z*axis.x
    const radius=along*c+p.y*s,offset=p.y*c-along*s
    inner=Math.min(inner,radius);outer=Math.max(outer,radius)
    low=Math.min(low,offset);high=Math.max(high,offset)
  }
  return {inner,outer,offset:(low+high)/2}
}

// Stop the cheeks at the bearing foundations. The head and tail of
// the course disappear under removable boards carried by the last stones.
function raceLining({seed,detail,anchors,lineShaft}) {
  const {wheel:{axis,pivot},waterY}=lineShaft
  const flow=vec(axis.z,0,-axis.x)
  const plane=frame(vec(pivot.x,waterY,pivot.z),vec().copy(axis),flow,up)
  const work=new Assembly({kind:'mill-race',anchors,parts:[],seed,detail})
  for(const end of [-1,1]){
    for(const side of [-1,1]){
      const x=side*.854, start=side===1&&end===1?1.586:.51
      const n=start>1?2:4
      for(let i=0;i<n;i++){
        const d=(2.676-start)/n, z=end*(start+(i+.5)*d)
        ashlar(work,'race-cheek',plane,box(x-.133,x+.133,z-d/2,z+d/2),-.744,.226,{},undefined,.016)
      }
    }
    for(let i=0;i<3;i++){
      const endPoint=x=>place(plane,x,end*(2.111+.224*i),.276)
      timber(work,'race-board',endPoint(-1.032),endPoint(1.032),.219,.1,flow,i===1?heart:oak)
    }
  }
  return finish(work,waterY).group
}

// A short course in the excavated bed. All four edges end inside the
// banks, including when the workshop is turned on the studio plot.
export function millRace(build,heightAt) {
  const {wheel,waterY,brake}=build.plan.lineShaft
  const {pivot,axis,width,paddles}=wheel, fx=axis.z,fz=-axis.x
  const section=paddleSection(build,wheel)
  const path=[-1,1].map(side=>{
    const d=side*(wheel.radius+.395)
    return {x:pivot.x+d*fx,y:0,z:pivot.z+d*fz}
  })
  const geometry=createCourseGeometry(T,path,{width:width+.682,step:.087,across:22})
  const {position,shore}=geometry.attributes
  for(let i=0;i<position.count;i++){
    const depth=waterY-heightAt(position.getX(i),position.getZ(i))
    // The banks occlude the sheet. Keep the stream preset's white
    // shoreline outside the visible bed. Only the paddles stir foam.
    shore.setX(i,T.MathUtils.clamp(depth/.79,.26,1))
  }
  const water=createWaterSurface(T,{geometry,waterLevel:waterY,matchScene:true,name:'Mill race',
    flowDir:[fx,fz],flowSpeed:1.55,windSpeed:0,ripple:.44,waterDepth:.72,shoreFade:.08,
    sunDir:[-.88,1.17,.88],sunColor:0x938469,skyColor:0xa8b5b7,
    deepColor:0x36554c,shallowColor:0x808a6d,clarity:.62,causticsStrength:.07,foamStrength:.62})
  const {mesh,uniforms}=water
  mesh.renderOrder=1
  // At most three adjacent floats can meet the surface. Keep their
  // slots stable when a float leaves and the next one enters.
  const stations=[-.394,-.207,0,.207,.394].map(k=>k*width)
  const emitters=[0,1,2].flatMap(x=>stations.map(z=>({x,z,radius:.037,speed:1.34,size:.0068})))
  const pose={}, launch={}, hit={}
  let driveAt
  function crossing(slot,state){
    const angle=T.MathUtils.degToRad(state.wheel)
    for(let i=slot;i<paddles;i+=3){
      const a=angle+i*2*Math.PI/paddles, c=Math.cos(a),s=Math.sin(a)
      if(s>=0)continue
      const r=(waterY-pivot.y-c*section.offset)/s
      if(r<section.inner||r>section.outer)continue
      hit.along=r*c-section.offset*s
      hit.wet=T.MathUtils.smoothstep(section.outer-r,0,.086)
      hit.velocity=.57*c/s-.36
      hit.power=hit.wet*(1-state.brake/brake.stop)*(.63+.37*Math.abs(c))
      return hit
    }
  }
  const spray=createWaterSpray({emitters,budget:346,seed:build.plan.seed,families:true,blend:true,pause:.085,
    track(source,time,out){
      // Ask the same clock that poses the rig where the float was
      // at launch. A drop in flight no longer follows the turning wood.
      const contact=crossing(source.x,driveAt?driveAt(time,launch):pose)
      if(!contact||contact.power<=.01)return null
      const along=contact.along-.051
      out.x=pivot.x+fx*along+axis.x*source.z
      out.y=.004
      out.z=pivot.z+fz*along+axis.z*source.z
      out.vx=fx*contact.velocity
      out.vz=fz*contact.velocity
      out.speed=1.29*Math.sqrt(contact.power)
      return out
    }})
  spray.object.renderOrder=2
  mesh.add(spray.object)
  const eye={position:vec()}
  function setTime(seconds,motion,camera,height){
    driveAt=motion?.driveAt
    pose.wheel=motion?.channels[0].value??wheel.angle
    pose.brake=motion?.channels[1].value??brake.travel
    uniforms.uTime.value=seconds
    const impacts=uniforms.uImpacts.value
    impacts.fill(0)
    let j=0
    for(let slot=0;slot<3;slot++){
      const contact=crossing(slot,pose)
      if(!contact)continue
      // Renew only the short pressure line against each wet board.
      for(const z of stations){
        impacts[j++]=pivot.x+fx*contact.along+axis.x*z
        impacts[j++]=pivot.z+fz*contact.along+axis.z*z
        impacts[j++]=seconds-.034
        impacts[j++]=contact.wet*(.136+.162*(1-pose.brake/brake.stop))
      }
    }
    // The spray is a child of the surface. Measure apparent drop size
    // from the camera in that same frame, including a raised gauge.
    if(camera){
      eye.position.copy(camera.position).sub(mesh.position)
      eye.projectionMatrix=camera.projectionMatrix
    }
    spray.update(seconds,camera&&eye,height)
  }
  setTime(0)
  const lining=raceLining(build.plan)
  return {mesh,lining,setTime,dispose(){
    lining.removeFromParent()
    for(const child of lining.children){child.geometry.dispose();child.material.dispose()}
    mesh.removeFromParent()
    spray.dispose()
    water.dispose()
  }}
}
