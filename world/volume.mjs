import {createHash,randomUUID} from 'node:crypto'
import {constants,copyFileSync,existsSync,renameSync,unlinkSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'

// A second copy of the client must never silently borrow another folder's
// SQLite file, or its backend's API configuration, on the same loopback port.
export const editionId=root=>createHash('sha256').update(root+'|margin-4.3').digest('hex').slice(0,24)

function readable(file,backup=false){
 if(!existsSync(file)||!statSync(file).size)return false
 let handle
 try{
  handle=new DatabaseSync(file,{readOnly:true})
  if(handle.prepare('PRAGMA quick_check(1)').get()?.quick_check!=='ok')return false
  if(!backup)return true
  const has=name=>!!handle.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name)
  return (has('watch_bookmarks')&&!!handle.prepare('SELECT 1 FROM watch_bookmarks LIMIT 1').get())||
    (has('continuation_pages')&&!!handle.prepare('SELECT 1 FROM continuation_pages WHERE manual>0 LIMIT 1').get())
 }catch(e){
  // Do not switch branches on contention, a full disk or a permissions error.
  if([11,26].includes(e.errcode&255))return false
  throw e
 }finally{handle?.close()}
}

export function openEdition(dir){
 const original=join(dir,'greyhaven-margin-4.db')
 const backup=join(dir,'greyhaven-margin-4.backup.db')
 const alternate=join(dir,'greyhaven-margin-4.recovered.db')
 const recover=existsSync(original)?(statSync(original).size>0||existsSync(backup)||existsSync(alternate))&&!readable(original):existsSync(alternate)||existsSync(backup)
 if(recover){
  if(!existsSync(alternate)){
   if(!readable(backup,true))throw Error('案卷损坏，未找到完整的独立备份。原件已保留。')
   copyFileSync(backup,alternate,constants.COPYFILE_EXCL)
  }
  if(!readable(alternate,true))throw Error('恢复卷不可用。原卷和独立备份已保留。')
 }
 const db=new DatabaseSync(recover?alternate:original)
 return {db,recovered:recover,checkpoint(){
  const tmp=join(dir,'greyhaven-'+randomUUID()+'.tmp')
  try{
   // Run only after a successful hand save. Never copy a working SQLite
   // file with a live journal. Failed snapshots keep the prior backup.
   db.prepare('VACUUM INTO ?').run(tmp)
   if(!readable(tmp,true))throw Error('未找到手动存档。')
   renameSync(tmp,backup)
   return true
  }catch{
   try{unlinkSync(tmp)}catch{}
   return false
  }
 }}
}
