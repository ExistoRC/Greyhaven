// Offline compilation of the same models used by the game. No player data.
import {create} from '../world/watch.mjs'
import {jobs,cast} from '../world/wards/routine.mjs'
import {existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../',import.meta.url))
const dest=join(root,'godot','cache14')
const seen=new Map()
for(const p of create('test_margin_v4').people)seen.set(p.id,{id:p.id,job:p.job,gender:p.sex,age:p.age})
for(const [id,shift] of Object.entries(jobs)){
 const p=cast[id]
 seen.set(id,{id,job:p.job,age:p.age,gender:1-shift[2]})
}
for(const p of [{id:'abel',job:'退役船医',age:68,gender:1},{id:'dor',job:'救生所缝帆工',age:49,gender:0}])seen.set(p.id,p)
assert.equal(seen.size,220)
for(const {id,job,age,gender} of seen.values())assert(/^[a-z][a-z0-9]+$/.test(id)&&job&&age>0&&[0,1].includes(gender),id)
const consoleExe=join(root,'tools','godot451','Godot_v4.5.1-stable_win64_console.exe')
const bin=process.env.GODOT_BIN||(existsSync(consoleExe)?consoleExe:consoleExe.replace('_console.exe','.exe'))
assert(existsSync(bin),'Install Godot 4.5.1 or set GODOT_BIN first')
mkdirSync(dest,{recursive:true})
writeFileSync(join(dest,'profiles.json'),JSON.stringify([...seen.values()])+'\n')
const r=spawnSync(bin,['--headless','--audio-driver','Dummy','--log-file',join(dest,'build.log'),'--path',join(root,'godot'),'--script','res://field09/bake.gd'],{cwd:root,windowsHide:true,stdio:'inherit'})
if(r.error)throw r.error
assert.equal(r.status,0)
