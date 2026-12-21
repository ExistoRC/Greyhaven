// Shared by conversations, physical encounters and visible paths.
import {readFileSync} from 'node:fs'
import {linked,locateIn,shiftList,points,onStairs,streetSlots} from './routine.mjs'
import {shiftsById} from './neighbours.mjs'
const survey=readFileSync(new URL('../../godot/town09/plan.gd',import.meta.url),'utf8')
const districts=Object.fromEntries([...survey.split('const DISTRICTS=')[1].split('}')[0].matchAll(/"(\w+)":Rect2\(([\d., -]+)\)/g)].map(m=>[m[1],m[2].split(',').map(Number)]))
export const streetZone=([x,z])=>onStairs([x,z])?'market':Object.keys(districts).find(id=>{
 const [u,v,a,b]=districts[id]
 return x>=u&&x<u+a&&z>=v&&z<v+b
})??'street'
export function actualSite(w,id,ms=w.clock.nowMs){
 if(!linked(w))return
 if(shiftsById[id]&&!w.watch.postings[id]){
  const seg=locateIn(shiftList(w,id),ms/1000)
  if(!seg)return 'home-'+id
  if(seg.from!==seg.to)return 'in-transit'
  if(seg.indoor)return 'inside-'+seg.to
  return streetZone(points[seg.to])
 }
 if(id==='martha'&&w.turn===1&&w.clock.early&&ms<=36000000)return 'east'
 if(['grace','nelly','martha','noah','hermann'].includes(id)){
  const actors=streetSlots(w,ms)
  if(!Object.hasOwn(actors,id))return
  const s=actors[id]
  if(!s)return 'home-'+id
  if(s.from!==s.to)return 'in-transit'
  return streetZone(points[s.to])
 }
}
export const publicSite=place=>place&&place!=='in-transit'&&place!=='route'&&!place.startsWith('home-')&&!place.startsWith('inside-')
