// Standalone memory adapter for Greyhaven's three days. It stores the exact
// witnessed excerpt on the active branch and considers only prior deliveries.
// The full author's writing environment is neither shipped nor required.

import {createHash} from 'node:crypto'

export function attendedChapter(work,chapter,id){
 return work.characterIds.includes(id)&&chapter.characterIds.includes(id)
}

export function prepareStoryRecords(items,work,chapter,subjects){
 const records=items.map((item,index)=>{
  const visible=chapter.branchId===work.branchId&&chapter.povOverride===item.characterId&&
   attendedChapter(work,chapter,item.characterId)&&item.sourceQuote===chapter.content&&
   item.sourceQuote.endsWith('：'+item.value)
  const matched=subjects.filter(p=>p.id===item.characterId&&p.name===item.subject)
  // This key is local to one branch. Never seed replay order with a random
  // branch UUID or localized text. Validate the branch separately on every read.
  const key=[chapter.id,index,item.object,item.characterId]
  const id=createHash('sha256').update(JSON.stringify(key)).digest('hex')
  return {...item,id,branchId:work.branchId,chapterId:chapter.id,order:chapter.order,
   ambiguousSource:!visible,ambiguousSubject:matched.length!==1,warnings:[]}
 })
 return {records}
}

export function storyIndex(work){
 return new Map(work.chapters.map(c=>[c.id,{chapterId:c.id,owner:c.povOverride,quote:c.content}]))
}

export function storyStateView(work,target,options={}){
 const knowledge=[]
 const pov=options.forWriting?target.povOverride:null
 if(target.branchId&&target.branchId!==work.branchId)return {knowledge}
 for(const [i,c] of work.chapters.entries()){
  const m=c.storyMemory
  if(!m||c.order!==i+1||c.order>=target.order||c.branchId!==work.branchId||
   !m.coverage?.complete||m.sourceOrder!==c.order||m.branchId!==work.branchId||
   m.chapterId!==c.id||m.quote!==c.content||m.owner!==c.povOverride||
   (pov&&c.povOverride!==pov))continue
  for(const r of m.records){
   if(r.kind!=='knowledge'||r.status!=='confirmed'||r.timeScope!=='current'||r.warnings?.length||
    r.ambiguousSource||r.ambiguousSubject||r.chapterId!==c.id||r.branchId!==c.branchId||
    r.order!==c.order||r.characterId!==c.povOverride||!attendedChapter(work,c,r.characterId)||
    r.sourceQuote!==c.content||!c.content.endsWith('：'+r.value))continue
   knowledge.push(r)
  }
 }
 return {knowledge}
}

export function chooseBehindCandidate(work,scope,candidates){
 const chapters=new Map(scope.members.map(c=>[c.id,c]))
 const available=candidates.filter(x=>x.confirmed&&x.visible&&x.branchId===work.branchId&&
  chapters.has(x.chapterId)&&work.characterIds.includes(x.characterId)&&work.characterIds.includes(x.target))
 // The save's local key identifies a receipt. It must not settle ties between
 // competing messengers. Reconstruct the published ordering of the witnessed
 // source using its canonical text, irrespective of the storage adapter.
 const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
 const order=x=>{
  const page=chapters.get(x.chapterId)
  const row=page.storyMemory?.records.find(r=>r.id===x.eventId)
  if(!row)return x.eventId
  const source=[work.id,page.id,digest(page.content)]
  const statement=[row.kind,row.subject,row.object,row.action,row.value,row.sourceQuote]
  return digest(source.concat(statement)).slice(0,24)
 }
 const chosen=available.sort((a,b)=>Number(b.urgent)-Number(a.urgent)||
  Number(b.linked)-Number(a.linked)||b.supports-a.supports||order(a).localeCompare(order(b)))[0]
 return chosen?{...chosen,basis:chosen.chapterId}:null
}









