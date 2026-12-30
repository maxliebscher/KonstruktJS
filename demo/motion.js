import { createGateRig, createCoverRig, createMotionRig } from '../src/index.js'
import { updateDoorClearance } from '../src/workshop/hinges.js'
const smooth=t=>t*t*(3-2*t)
const cycle=t=>smooth(Math.min(1,Math.min(t,1-t)*2.35))
export function gateSummary(gate,clearWidth=gate.clearWidth){
  return gate.width.toFixed(2)+' m between jambs · '+(clearWidth<.005?'Closed':clearWidth.toFixed(2)+' m clear')
}
export function motionName(model){
  const {plan}=model
  if(plan.cover)return 'Try cover'
  if(plan.gates?.[0]?.leaves?.length)return 'Swing gate'
  return fittingName(model)
}
// The studio owns one clock. A short demonstration ends exactly at the
// chosen recipe, including a door or shutter that was already open.
export function fittingName({plan}){
  if(plan.playFrame?.seats.length)return plan.playFrame.seats.length===1?'Try swing':'Try swings'
  if(plan.vault?.gates.some(g=>g.maxLift>0))return 'Move gates'
  if(plan.greenhouse?.door?.mode==='leaf'||plan.greenhouse?.vents.length)return 'Air out'
  if(plan.shipMill)return 'Run mill'
  if(plan.ruinBridge?.hoist)return 'Hoist basket'
  if(plan.treadwheelCrane||plan.houseHoist)return 'Hoist hook'
  if(plan.lineShaft)return 'Run shaft'
  if(plan.waterMill)return 'Turn wheel'
  return ''
}

function fittings(model){
  const rig=createMotionRig(model), {channels}=rig, {plan}=model
  const hoist=plan.treadwheelCrane??plan.houseHoist
  if(hoist||plan.lineShaft){
    const [drive,brake]=channels
    const reach=hoist?(hoist.lift<hoist.maxLift/2?1:-1)*(plan.treadwheelCrane ? .54 : 1.04):0
    const duration=plan.lineShaft?12:13, pose={}
    function at(t,out){
      const run=Math.min(1,Math.max(0,(t-.09)/.82))
      out[drive.id]=run===0||run===1?drive.initial:
        hoist?drive.initial+reach*cycle(run):(drive.initial+360*smooth(run))%360
      out.brake=brake.initial*(1-smooth(Math.min(1,Math.min(t,1-t)/.09)))
      return out
    }
    return {...rig,duration,
      driveAt:(seconds,out)=>at(Math.min(1,Math.max(0,seconds/duration)),out),
      readout:()=>hoist?'Lift · '+drive.value.toFixed(2)+' m':'Wheel · '+Math.round(drive.value)+'°',
      setProgress(t){
        if(t===0||t===1){rig.reset();return}
        rig.set(at(t,pose))
      }}
  }
  if(plan.shipMill){
    const {waterY,wheel,maxWaterY}=plan.shipMill, speed=1.8
    const duration=2*Math.PI*wheel.radius*3/speed, rise=Math.min(.32,maxWaterY-waterY)
    return {...rig, duration,
      readout:()=>'Wheel · '+Math.round(channels[0].value)+'° · Water '+channels[1].value.toFixed(2)+' m',
      setProgress(t){
        if(t===0||t===1){rig.reset();return}
        rig.set({wheel:(wheel.angle+360*t)%360,waterLevel:waterY+rise*cycle(t)})
      }}
  }
  if(plan.ruinBridge?.hoist){
    const [{initial,min,max}]=channels, reach=max-min
    const turn=(max-initial)/(2*reach)
    return {...rig, duration:2*reach/.56,
      readout:()=>'Basket · '+channels[0].value.toFixed(2)+' m above water',
      setProgress(t){
        if(t===0||t===1){rig.reset();return}
        const basket=t<turn?initial+(max-initial)*smooth(t/turn):
          t<turn+.5?max-reach*smooth((t-turn)*2):
          min+(initial-min)*smooth((t-turn-.5)/(.5-turn))
        rig.set({basket})
      }}
  }
  const values={}, swing=plan.playFrame?.seats[0]
  // Two periods at the surveyed rope length. Taper the applied impulse
  // near both endpoints so a still seat starts and finishes at rest.
  const wheel=plan.waterMill?.wheel
  const duration=wheel?8:swing?4*Math.PI*Math.sqrt(swing.ropeLength/9.81):5
  // Read only the active channels. A complete collision snapshot would
  // allocate boxes for every member just to display two measurements.
  function readout(){
    if(plan.vault)return 'Gate openings · '+channels.map(c=>c.value.toFixed(2)+' m').join(' / ')
    if(swing)return (channels.length===1?'Seat':'Seats')+' · '+channels.map(c=>Math.round(c.value)+'°').join(' / ')
    if(wheel)return 'Wheel · '+Math.round(channels[0].value)+'°'
    const door=plan.greenhouse.door
    const parts=channels.map(c=>(c.id==='door'?'Door ':'Vent ')+Math.round(c.value)+'°')
    if(door?.mode==='leaf')parts.unshift(updateDoorClearance(door,channels[0].value).clearWidth.toFixed(2)+' m clear')
    return parts.join(' · ')
  }
  return {...rig, duration, readout, setProgress(t){
    if(t===0||t===1){rig.reset();return}
    // Speed up, run with the current and coast back to the chosen angle.
    if(wheel){rig.set({wheel:(wheel.angle+720*smooth(t))%360});return}
    const phase=4*Math.PI*t, ramp=smooth(Math.min(1,8*Math.min(t,1-t)))
    for(const [i,c] of channels.entries()){
      const a=c.initial
      if(swing){
        const amplitude=Math.max(Math.abs(a),i?24:33)
        const impulse=Math.sqrt(amplitude*amplitude-a*a)*(i?-1:1)
        values[c.id]=a*Math.cos(phase)+impulse*Math.sin(phase)*ramp
      }else{
        const delay=channels.length>1?.18:0
        const local=Math.max(0,Math.min(1,(t-i*delay)/(1-delay)))
        const target=a>c.max/2?0:c.max
        values[c.id]=a+(target-a)*cycle(local)
      }
    }
    rig.set(values)
  }}
}
export function motionFor(model){
  if(fittingName(model))return fittings(model)
  const {plan}=model
  if(plan.cover){
    const rig=createCoverRig(model), start=plan.cover.progress, target=start<.5?1:0
    return {group:rig.group, dispose:rig.dispose, duration:5, get tip(){return rig.tip},
      setProgress(t){rig.setProgress(start+(target-start)*cycle(t))}}
  }
  if(plan.gates?.[0]?.leaves?.length){
    const rig=createGateRig(model), gate=plan.gates[0]
    const [a,b]=gate.leaves.map(l=>l.angle)
    const swing=(angle,t)=>angle+((Math.abs(angle)>42?0:Math.min(92,gate.maxAngle??105))-angle)*t
    // Keep the live clearWidth getter when adding the preview controls.
    return Object.assign(rig,{
      duration:3.2,
      readout:()=>gateSummary(gate,rig.clearWidth),
      setProgress(t){
        const f=cycle(t)
        rig.setAngles(swing(a,f),swing(b??a,f))
      }
    })
  }
}

// Export engine calls only. Timing belongs to the host application.
export function motionRecipe(model){
  const {plan}=model
  if(!motionName(model))return null
  if(plan.shipMill)return {factory:'createMotionRig',command:'rig.advance(1 / 30, 1.8, model.plan.shipMill.waterY) // seconds, m/s, metres'}
  if(plan.ruinBridge?.hoist)return {factory:'createMotionRig',command:'rig.set({ basket: 0.6 }) // metres above water'}
  if(plan.treadwheelCrane||plan.houseHoist)return {factory:'createMotionRig',command:'rig.set({ brake: 0, lift: 1.8 }) // metres'}
  if(plan.lineShaft)return {factory:'createMotionRig',command:'rig.set({ brake: 0, wheel: 65 }) // degrees'}
  if(plan.cover)return {factory:'createCoverRig',command:'rig.setProgress(0.5) // 0 to 1'}
  if(plan.gates?.[0]?.leaves?.length) {
    const angle=Math.min(65,plan.gates[0].maxAngle??105)
    return {factory:'createGateRig',command:'rig.setAngles('+angle+') // degrees'}
  }
  let values,unit='degrees'
  if(plan.vault){
    values=Object.fromEntries(plan.vault.gates.map((g,i)=>[g.id,i?0:Math.min(.4,g.maxLift)]))
    unit='metres'
  }else if(plan.playFrame){
    values=Object.fromEntries(plan.playFrame.seats.map((s,i)=>[s.id,i?-12:24]))
  }else if(plan.waterMill){
    values={wheel:75}
  }else{
    values=plan.greenhouse.door?.mode==='leaf'?{door:85}:{}
    plan.greenhouse.vents.forEach((v,i)=>{values['vent-'+i]=30})
  }
  return {factory:'createMotionRig',command:'rig.set('+JSON.stringify(values)+') // '+unit}
}
