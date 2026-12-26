// Dedicated in-memory server for every route. Uses neither a player slot nor API access.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'outputs/lamplight-check')
mkdirSync(out,{recursive:true})
const env={...process.env,APPDATA:out,SUBQ_API_KEY:'',OPENAI_API_KEY:'',GH_LOCAL_SESSION:'',GH_END_MODEL:''}
const hooks={cwd:root,env,windowsHide:true}
const routes={
 friends:['old_friends_play','OLD FRIENDS PASS'],
 friends_en:['old_friends_play','OLD FRIENDS PASS','--en','--audit-en'],
 foreman:['old_friends_play','OLD FRIENDS PASS','--foreman','--en','--audit-en'],
 supper:['old_friends_play','OLD FRIENDS PASS','--promise'],
 transit:['transit_play','TRANSIT PASS'],
 second:['second_voice_play','SECOND VOICE PASS'],
 second_en:['second_voice_play','SECOND VOICE PASS','--en','--audit-en'],
 first:['first_watch_play','FIRST WATCH PASS'],
 first_en:['first_watch_play','FIRST WATCH PASS','--en','--audit-en'],
 footsteps:['footsteps_play','FOOTSTEPS PASS'],
 footsteps_en:['footsteps_play','FOOTSTEPS PASS','--en','--audit-en'],
 doors:['ward_play','DOORS PASS 19','--en','--audit-en'],
 quiet:['ward_play','EAST DELIVERY PASS accepted'],
 errand:['ward_play','EAST DELIVERY PASS refused'],
 wards:['ward_play','THREE WARDS PASS'],
 wards_en:['ward_play','THREE WARDS PASS','--en','--audit-en'],
 permit:['yard_play','YARD HTTP PASS'],
 caught:['yard_play','YARD HTTP PASS','--caught'],
 sneak:['yard_play','YARD HTTP PASS','--sneak'],
 room:['lamplight_play','LAMPLIGHT PASS'],
 english:['lamplight_play','LAMPLIGHT PASS','--en','--audit-en'],
 full:['release_play','ENDINGS PASS','--continue-test']
}
const chosen=process.argv.slice(2).filter(k=>!k.startsWith('--'))
const render=process.argv.includes('--render')
const ready='http://127.0.0.1:47929/ready'
const ping=()=>fetch(ready,{redirect:'error',signal:AbortSignal.timeout(600)}).then(r=>r.text()).catch(()=>'')
for(const key of chosen.length?chosen:Object.keys(routes)){
 assert(Object.hasOwn(routes,key),'unknown route')
 const [script,pass,...params]=routes[key]
 assert(!await ping(),'An existing test service occupies 47929')
 const backend=spawn(process.execPath,['world/service.mjs','--watch09','--margin-4','--east-test'],{...hooks,stdio:['ignore','inherit','inherit']})
 try{
  let status
  for(let i=0;i<60&&!status;i++){await delay(120);status=await ping()}
  assert.equal(status,'greyhaven-watch-test')
  const args=[...process.argv.includes('--verbose')?['--verbose']:[],...render?['--windowed','--resolution','1440x900','--position','-1800,-1200']:['--headless'],'--audio-driver','Dummy','--quit-after','25000','--path','godot','--log-file',join(out,key+'.log'),'--script','res://watch09/'+script+'.gd','--','--watch-test','--margin-4','--'+key,...params]
  if(render)args.push('--preview')
  const g=spawn(join(root,'tools/godot451/Godot_v4.5.1-stable_win64_console.exe'),args,hooks)
  let log=''
 for(const stream of [g.stdout,g.stderr])stream.on('data',b=>{
  if(log.length<48_000)process.stdout.write(b)
  if(log.length<500_000)log+=b
 })
  const deadline=setTimeout(()=>g.kill(),150000)
  const [code]=await once(g,'close')
  clearTimeout(deadline)
  assert(code===0&&log.includes(pass)&&!/^SCRIPT ERROR|^ERROR:/m.test(log),'Failed '+key+' route. See '+key+'.log')
 }finally{
  if(backend.exitCode===null){
   const closed=once(backend,'exit')
   backend.kill()
   await closed
  }
 }
}
