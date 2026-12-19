// Same publicly walkable thresholds as godot/streets/town_paths.gd. Verify the
// crossing point against its two sides instead of trusting a claimed destination.
const areas={
 desk:[-3.6,2,7.2,7.7],post:[-1.68,-9.15,5.3,6.6],counter:[-3.6,-9.4,1.26,3.26],
 east:[-3.6,-16.8,3.2,5.28],alley:[-16.62,-16.8,4.68,5.28],
 gate:[-16.62,-23.3,4.68,5.1],pier:[-3.6,-28.5,7.2,5.65]
}
const arrivals={desk:[0,7.8],post:[0,-4],counter:[-2.65,-7.75],east:[-1.8,-14.25],
 alley:[-14,-14.25],gate:[-14,-21],pier:[0,-26],street:[0,-10]}
export function footZone(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x < -16.61||x>3.56||z < -28.41||z>9.6)return null
 if(x < -3.56&&(z < -23.39||z>1.35||x > -11.95&&z < -3.87&&z > -18.13))return null
 if(z>1.57&&z<2.43&&Math.abs(x)>.74)return null
 for(const [id,[u,v,width,height]] of Object.entries(areas)){
  if(x>=u&&x<u+width&&z>=v&&z<v+height)return id
 }
 return 'street'
}

export function stepThrough(w,where,x,z){
 const edge=areas[where==='street'?w.where:where]
 if(!edge||!(where==='street'||w.where==='street')||footZone(x,z)!==where)return false
 const [u,v,width,height]=edge
 const dx=Math.abs(x-u-width/2)-width/2,dz=Math.abs(z-v-height/2)-height/2
 if(Math.abs(Math.max(dx,dz))>.14)return false
 const {point,ms}=w.steps??{point:arrivals[w.where],ms:w.clock.nowMs}
 const distance=Math.hypot(x-point[0],z-point[1])
 // Up to a quarter second of local input between a frame and an acknowledgement.
 if(distance>1+Math.max(0,w.clock.nowMs-ms)*.0038)return false
 w.steps={point:[x,z],ms:w.clock.nowMs}
 return true
}
export function arrived(w){
 w.steps={point:arrivals[w.where],ms:w.clock.nowMs}
}
