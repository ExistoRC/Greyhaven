// Copyright 2026 Manflux万象漫流. SPDX-License-Identifier: Apache-2.0
// No character names, narrative conditions, model inference or graphics.
import {readFileSync} from 'node:fs'
export const calendar=JSON.parse(readFileSync(new URL('./ward-calendar.json',import.meta.url),'utf8'))
export function activity(row,minute) {
 const [wake,sleep,periods,meals]=row[3][Math.floor(minute/1440)]??[0,0,[],[]]
 const t=minute%1440,shift=periods.find(([a,b])=>a<=t&&t<b)
 const serving=meals.find(([at,k])=>t>=at&&t<at+10&&k!==7)
 const asleep=sleep===null?t<wake:wake<=sleep?t<wake||t>=sleep:t>=sleep&&t<wake
 return {working:!!shift,asleep:!shift&&asleep&&!serving,meal:serving?.[1]??-1}
}
const sampleCache=new Map()
export function areaSample(minute,source=calendar) {
 // Sample once per ten-minute roster interval. A care shift may be at home.
 const frame=Math.min(4310,Math.max(0,Math.floor(minute/10)*10))
 if(source===calendar&&sampleCache.has(frame))return sampleCache.get(frame)
 const sums=[]
 for(const p of source){
  const [area,home]=p,{working,asleep,meal}=activity(p,frame)
  const v=sums[area]??={homes:new Set(),residents:0,onShift:0,sleeping:0,eating:0}
  v.homes.add(home)
  v.residents++
  if(working)v.onShift++
  if(asleep)v.sleeping++
  if(meal>=0)v.eating++
 }
 const result=sums.map(v=>({...v,homes:v.homes.size}))
 if(source===calendar)sampleCache.set(frame,result)
 return result
}

// The input is a symmetric walk graph. Each node has an 8-bit exit mask,
// clockwise from east for four orthogonal directions, then four diagonals.
// Coordinates, lane rules and physical artwork are supplied by the host.
export function network({width,height,x,z,scale,data},points){
 const flags=Buffer.from(data,'base64'),size=width*height
 if(size!==flags.length||scale<=0)throw Error('Bad movement data')
 const index=([a,b])=>Math.round((a-x)*scale)+width*Math.round((b-z)*scale)
 const coords=i=>[x+(i%width)/scale,z+Math.floor(i/width)/scale]
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 const edges=[1,width,-1,-width,width+1,width-1,-width-1,-width+1]
 const nodes=new Map(Object.entries(points).map(([id,p])=>[id,index(p)]))
 for(const [name,i] of nodes)if(!flags[i]||dist(points[name],coords(i))>.01)throw Error('Invalid destination '+name)
 const graph=new Map(),pairs=new Map()
 function routes(to){
  const sink=nodes.get(to)
  if(sink===undefined)throw Error('Unknown destination')
  if(graph.has(sink))return graph.get(sink)
  // Small integer edge lengths let a bucketed priority queue replace a heap.
  const cost=new Int32Array(size).fill(-1),next=new Int32Array(size)
  cost[sink]=0;next[sink]=sink
  const open=[[sink]]
  for(let d=0;d<open.length;d++){
   if(!open[d])continue
   for(const i of open[d]){
    if(cost[i]!==d)continue
    const mask=flags[i]
    for(let k=0;k<8;k++)if(mask&(1<<k)){
     const j=i+edges[k],w=d+(k<4?10:14)
     if(cost[j]>=0&&cost[j]<=w)continue
     next[j]=i;cost[j]=w;(open[w]??=[]).push(j)
    }
   }
  }
  if(graph.size>=22)graph.delete(graph.keys().next().value)
  const result={cost,next,sink};graph.set(sink,result)
  return result
 }
 function snap(p) {
  const i=index(p)
  if(flags[i]&&dist(p,coords(i))<=.71/scale)return i
  let best=-1,r=Infinity
  for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
   const j=i+width*a+b
   if(flags[j]&&dist(p,coords(j))<r){best=j;r=dist(p,coords(j))}
  }
  return r<=1.45?best:-1
 }
 function meters(p,to){
  const i=snap(p)
  if(i<0)return Infinity
  const {cost}=routes(to)
  return cost[i]<0?Infinity:cost[i]/(10*scale)+dist(p,coords(i))
 }
 function path(from,to){
  const key=from+'/'+to
  if(pairs.has(key))return pairs.get(key)
  const {sink,next,cost}=routes(to)
  let i=nodes.get(from),dir=0,total=0
  if(i===undefined||cost[i]<0)throw Error('No route for '+key)
  const vertices=[[...coords(i),0]]
  while(i!==sink){
   const step=next[i]-i
   total+=([1,width].includes(Math.abs(step))?1:Math.SQRT2)/scale
   i+=step
   if(step===dir)vertices.pop()
   vertices.push([...coords(i),+total.toFixed(5)])
   dir=step
   if(total>size)throw Error('Loop in travel mesh')
  }
  pairs.set(key,vertices)
  return vertices
 }
 // A saved position can fall a few centimetres inside a new handrail.
 function nearest(p,limit=1.45){
  const i=snap(p)
  return i>=0&&dist(p,coords(i))<=limit?coords(i):null
 }
 return {path,meters,snap,nearest}
}
export function interpolate(points,t){
 if(!points?.length)return null
 const target=points.at(-1)[2]*Math.max(0,Math.min(1,t))
 const i=points.findIndex(v=>v[2]>=target)
 if(i<1)return points[0].slice(0,2)
 const a=points[i-1],b=points[i],k=(target-a[2])/(b[2]-a[2])
 return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]
}
