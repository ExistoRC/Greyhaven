import {createHash} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'

const format=1
const stale=()=>{throw Error('续篇进度已更新，请重新打开后再操作。')}
const damaged=()=>{throw Error('这页续篇记录损坏，原有进度已保留。')}
function checkKey(key){
 if(typeof key!=='string'||!key.trim()||key.length>256||key.includes('\0'))throw Error('续篇分卷编号无效。')
}
function checkSeed(a,b){
 if(!isDeepStrictEqual(a.seed,b?.seed))throw Error('这页续篇与前三日的结案记录不符。')
}
function encode(state){
 try{
  return JSON.stringify(state,(_,v)=>{
   if(typeof v==='number'&&!Number.isFinite(v)||typeof v==='function'||typeof v==='symbol')damaged()
   return v
  })
 }catch{throw Error('无法保存这一步，原有进度已保留。')}
}
function parse(content){
 let state
 try{state=JSON.parse(content)}catch{damaged()}
 if(!['public','private','echo'].includes(state?.seed?.route)||
    !Number.isInteger(state.day)||state.day<4||state.day>30||
    !Array.isArray(state.history)||typeof state.ending!=='string')damaged()
 return state
}

// Include the book and both pointers in the checksum. Copying valid JSON
// from a different branch or moving the bookmark cannot silently change play.
function checksum(key,{version,rev,prior,manual,content}){
 return createHash('sha256').update(JSON.stringify([key,version,rev,prior,manual])).update(content).digest('hex')
}
function decode(key,page){
 if(!page)damaged()
 if(page.version!==format)throw Error('这份续篇的存档版本不兼容，原件已保留。')
 if(!Number.isSafeInteger(page.rev)||page.rev<1||
    ![page.prior,page.manual].every(n=>Number.isSafeInteger(n)&&n>=0&&n<page.rev)||
    typeof page.content!=='string'||page.digest!==checksum(key,page))damaged()
 return {...page,state:parse(page.content)}
}

// Append-only pages. A pointer refers to an earlier page of this same book.
// Undo follows the prior pointer, but always publishes a NEW revision so an
// old window cannot become current again by waiting for a rewind.
export function shelf(db){
 db.exec(`CREATE TABLE IF NOT EXISTS continuation_pages(
  book TEXT NOT NULL, rev INTEGER NOT NULL, version INTEGER NOT NULL,
  prior INTEGER NOT NULL, manual INTEGER NOT NULL, content TEXT NOT NULL,
  digest TEXT NOT NULL, PRIMARY KEY(book,rev)) WITHOUT ROWID`)
 const latest=db.prepare('SELECT * FROM continuation_pages WHERE book=? ORDER BY rev DESC LIMIT 1')
 const find=db.prepare('SELECT * FROM continuation_pages WHERE book=? AND rev=?')
 // One compare-and-insert, also safe inside the caller's transaction.
 const append=db.prepare(`INSERT INTO continuation_pages(book,rev,version,prior,manual,content,digest)
  SELECT ?,?,?,?,?,?,? WHERE (SELECT COALESCE(MAX(rev),0) FROM continuation_pages WHERE book=?)=?`)

 function current(key){
  checkKey(key)
  const row=latest.get(key)
  if(!row)throw Error('尚未开启这份续篇。')
  return decode(key,row)
 }
 function checked(key,rev){
  const page=current(key)
  if(rev!==page.rev)stale()
  return page
 }
 function linked(key,page,rev){
  if(!rev)return null
  const row=find.get(key,rev)
  // One damaged older page must not make the intact current page unreadable.
  try{
   const target=decode(key,row)
   checkSeed(target.state,page.state)
   return target
  }catch{return null}
 }
 function record(key,page){
  const save=linked(key,page,page.manual)
  const prior=page.manual===page.prior?save:linked(key,page,page.prior)
  return {rev:page.rev,state:page.state,canLoad:!!save,canUndo:!!prior,saveDay:save?.state.day??0}
 }
 function write(key,source,content,prior,manual){
  const rev=source?.rev??0
  const page={version:format,rev:rev+1,content,prior,manual}
  if(!Number.isSafeInteger(page.rev))damaged()
  page.state=parse(content)
  if(source)checkSeed(source.state,page.state)
  const result=record(key,page)
  if(!append.run(key,page.rev,format,prior,manual,content,checksum(key,page),key,rev).changes){
   if(rev)stale()
   // Another client may have created this book during its first opening.
   const existing=decode(key,latest.get(key))
   checkSeed(existing.state,page.state)
   return record(key,existing)
  }
  return result
 }
 return {
  open(key,initialState){
   checkKey(key)
   const row=latest.get(key)
   if(!row)return write(key,null,encode(initialState),0,0)
   const page=decode(key,row)
   checkSeed(page.state,initialState)
   return record(key,page)
  },
  read(key){
   return record(key,current(key))
  },
  commit(key,rev,state){
   const page=checked(key,rev)
   return write(key,page,encode(state),rev,page.manual)
  },
  save(key,rev){
   const page=checked(key,rev)
   return write(key,page,page.content,rev,rev)
  },
  load(key,rev){
   const page=checked(key,rev)
   const save=linked(key,page,page.manual)
   if(!save)throw Error('没有可用的手动存档，当前进度已保留。')
   return write(key,page,save.content,rev,page.manual)
  },
  undo(key,rev){
   const page=checked(key,rev)
   const prior=linked(key,page,page.prior)
   if(!prior)throw Error('没有可撤回的上一步。')
   return write(key,page,prior.content,prior.prior,prior.manual)
  }
 }
}
