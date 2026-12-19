// Only the district, visible gesture and visible companion are preserved.
// Never derive a past shift from a townsperson's current knowledge or diary.
import {placeOf} from './evolution.mjs'
import {streetLife} from './social.mjs'

// Stable on-disk order. Append new districts rather than reordering old ones.
const places=['desk','post','east','pier','factory','counter','gate','alley','street']

function snapshot(w,ids,street){
 const byId=new Map(w.people.map(p=>[p.id,p]))
 const positions=new Map(ids.map((id,i)=>[id,i]))
 const actions=[],indices=new Map()
 const rows=ids.map(id=>{
  const person=byId.get(id),pose=street.get(id)
  if(!person||!pose)return null
  const place=places.indexOf(placeOf(w,person))
  if(place<0)return null
  if(!indices.has(pose.activityText)){
   indices.set(pose.activityText,actions.length)
   actions.push(pose.activityText)
  }
  return [place,indices.get(pose.activityText),positions.get(pose.companionId)??-1]
 })
 const time=w.events.find(e=>e.turn===w.turn)?.time
 return {turn:w.turn,time,actions,rows}
}

// Save at the start and end of an interval. A question can change a gesture
// within one interval, so the last observed pose replaces the earlier one.
export function recordShift(w){
 const history=w.shifts??={ids:w.people.map(p=>p.id),frames:[]}
 const frame=snapshot(w,history.ids,streetLife(w))
 history.frames=history.frames.filter(f=>f.turn<w.turn)
 history.frames.push(frame)
}

export function activityView(w,street=streetLife(w)){
 const ids=w.shifts?.ids??w.people.map(p=>p.id)
 const frames=(w.shifts?.frames??[]).filter(f=>f.turn<w.turn)
 // Reading and replaying are pure. Old saves with no log start at this point.
 frames.push(snapshot(w,ids,street))
 return {ids,places:[...places],factory:'北岸罐头厂 · 上工中',frames}
}
