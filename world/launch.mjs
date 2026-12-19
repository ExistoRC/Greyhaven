import {spawn} from 'node:child_process'
import {editionId} from './volume.mjs'
import {readTicket} from './access.mjs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {existsSync,mkdirSync,openSync,closeSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
const root=fileURLToPath(new URL('../',import.meta.url))
const bin=join(root,'tools','godot451','Godot_v4.5.1-stable_win64.exe')
const town=process.argv.includes('--town')
const watch=process.argv.includes('--watch09')
const study=watch&&process.argv.find(a=>/^--margin-[1234]$/.test(a))
const shared=study==='--margin-4'
const version=shared?'margin-4':study?'margin':watch?'091':town?'08':'07'
const port=shared?47847:study?47844:watch?47843:town?47841:47840
const base='http://127.0.0.1:'+port+'/ready'
const ai='http://127.0.0.1:47835/api/tags'
const serverOnly=process.argv.includes('--server')
if(!serverOnly&&!existsSync(bin))throw Error('Godot 4.5.1 for Windows is required. See RUN.md. 请把 Godot 解压到 tools/godot451/')
mkdirSync(join(root,'data'),{recursive:true})
async function read(url){
 try{const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(1100)})
  if(shared&&url===base&&r.headers.get('X-Greyhaven-Install')!==editionId(root))return 'other-installation'
  return await r.text()}
 catch{return ''}
}
function start(exe,args,file,env=process.env){
 const fd=openSync(join(root,'data',file+'.log'),'a')
 const child=spawn(exe,args,{cwd:root,windowsHide:true,detached:true,stdio:['ignore',fd,fd],env})
 closeSync(fd)
 child.on('error',e=>console.error(e.message))
 child.unref()
 console.log(file,child.pid)
}
const publicEnv=Object.fromEntries(Object.entries(process.env).filter(([k])=>k.toUpperCase()!=='SUBQ_API_KEY'))
if((!shared||process.env.GH_END_MODEL)&&!await read(ai))start('ollama.exe',['serve'],'local-model',{...publicEnv,OLLAMA_HOST:'127.0.0.1:47835',OLLAMA_NO_CLOUD:'1'})
let status=await read(base)
if(!status){
 start(process.execPath,['world/service.mjs',...(watch?['--watch09']:town?['--town']:[]),...(shared?['--margin-4','--managed',...(serverOnly?[]:['--auto-stop'])]:study?['--margin-lab']:[])],'world-'+version)
 for(let i=0;i<40&&!status;i++){await delay(250);status=await read(base)}
}
if(status==='other-installation')throw Error('Another copy is using port 47847. Close it before switching folders. 另一份灰港正在运行，请退出后等三秒再打开，避免串档。')
if(status!=='greyhaven-native-'+version)throw Error('Greyhaven service unavailable. Check data/world-'+version+'.log and port '+port+'. 无法启动灰港后端，请检查日志和端口。')
if(!serverOnly){
 if(shared)publicEnv.GH_LOCAL_SESSION=readTicket(editionId(root))

 const volumes=['--town','--letter','--notebook','--languages','--quay','--learn','--east']
 const volume=volumes.find(option=>process.argv.includes(option))
 const log='game-'+(study?study.slice(2):watch?'09':volume==='--learn'?'prologue':volume?.slice(2)??'07')+'.log'
 const args=watch?['res://watch09/game.tscn',...(study?['--',study]:[]),...(shared?process.argv.filter(x=>['--tide-trial','--hall-trial','--works-trial','--cape-trial','--council-A','--council-B','--council-C','--month','--en','--zh'].includes(x)):[])]:volume?['--',volume]:[]
 const game=spawn(bin,['--path',join(root,'godot'),'--log-file',join(root,'data',log),...args],{cwd:root,detached:true,stdio:'ignore',env:publicEnv})
 game.unref()
 console.log('Greyhaven',game.pid)
}
