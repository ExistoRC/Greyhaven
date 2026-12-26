import {at,MINUTE} from '../schedule.mjs'
import {memory} from '../evolution.mjs'

// A saved observation is never inferred from merely reaching a district.
// A 0.13 register with no leaf remains byte-for-byte unchanged until a choice.
export const entry=w=>w.watch?.folio?.voice
export const trialStart=at(8,10,1),trialEnd=at(20,30,2),cabinet=at(8,10,1)
export const shiftEnd=at(16,40,1),launch=at(13,0,1),castOff=at(18,0,1),roll=at(23,58,2)
export const stampKeys=['borrow','trace','counter','joel','chart','south','north','test','call','child','cade','begin','listen','pause','finish']
export const hasCopy=a=>!!(a?.trace||a?.counter)
export const wallTest=a=>!!(a?.south&&a?.north)
export const risk=w=>!!(w.order==='early'||w.act.breached||w.exposed||w.margin?.attention||w.watch?.cape?.pump)
export const withheld=w=>['omit','return'].includes(entry(w)?.closing)
export const votes=['wait','private','omit','return']
export const direction=w=>!!(entry(w)?.test||w.sawBell||w.watch?.cape?.pump)
export const officeOutcome=w=>w.act.verdict==='thirteen'&&!!(w.official?.shares===13||w.act.copy||w.act.trace||w.signed.length>=2||w.verifiedBy.some(id=>memory(w,id).some(x=>x.object==='double-check')))
export function validVoice(w){
 const a=entry(w)
 if(a===undefined)return true
 if(!a||a.branch!==w.work?.branchId||a.branch!==w.watch.folio.branch||a.version!==14||
   Object.keys(a).some(k=>![...stampKeys,'branch','version','publication','guess','gate','closing','reading','side','recalled'].includes(k)))return false
 const now=w.clock.nowMs,atLeast=(time,prior,minutes=0)=>prior&&time>=prior+minutes*MINUTE
 const has=k=>Object.hasOwn(a,k)
 if(!stampKeys.some(has)||stampKeys.some(k=>has(k)&&(!Number.isSafeInteger(a[k])||a[k]<at(10,26)||a[k]>now)))return false
 if(a.borrow&&(a.borrow>=at(10,50)||w.act.delivery!=='accepted'||!w.act.pledge||w.visit?.outcome!=='accepted'||
   (w.caseFile?.disclosure?.atMs&&a.borrow>=w.caseFile.disclosure.atMs)))return false
 if(a.trace&&(!atLeast(a.trace,a.borrow,1)||a.trace>=at(10,50)||a.counter))return false
 if(a.counter&&(a.counter>=shiftEnd||a.counter<(w.act.delivery==='absent'?at(16,24):at(10,30))))return false
 if(has('publication')!==has('joel')||a.joel&&(!['open','quiet'].includes(a.publication)||!atLeast(a.joel,a.trace||a.counter,3)||a.joel>=castOff))return false
 if(has('guess')!==has('chart')||a.chart&&(!['mine','pump','unsure'].includes(a.guess)||a.chart<trialStart||a.chart>=trialEnd))return false
 for(const k of ['south','north'])if(a[k]&&(!atLeast(a[k],a.chart,1)||a[k]>=trialEnd))return false
 if(has('side')!==has('test')||has('reading')!==has('test')||a.test&&(!['south','north'].includes(a.side)||!['wall','tube','unsure'].includes(a.reading)||!wallTest(a)||!atLeast(a.test,Math.max(a.south,a.north),1)||a.test>=trialEnd))return false
 if(a.call&&(!atLeast(a.call,a.test,2)||a.call>=shiftEnd))return false
 if(a.child&&(!atLeast(a.child,a.call,3)||a.child<launch+3*MINUTE||a.child>=castOff))return false
 if(a.cade&&(!a.child||!a.joel||!atLeast(a.cade,Math.max(a.child,a.joel),2)||a.cade>=castOff))return false
 if(has('gate')!==has('begin')||a.begin&&(!w.invited||!['public','private'].includes(a.gate)||a.begin<roll||a.begin>=at(7,20,3)))return false
 if(a.listen&&(!atLeast(a.listen,a.begin)||!direction(w)))return false
 if(has('recalled')!==has('pause')||a.pause&&(!atLeast(a.pause,a.listen||a.begin)||typeof a.recalled!=='boolean'))return false
 if(a.recalled&&(!w.sawBell||!w.hasName||!w.signed.length||!officeOutcome(w)))return false
 if(has('closing')!==has('finish')||a.finish&&(!votes.includes(a.closing)||!atLeast(a.finish,a.pause||a.listen||a.begin)||
    !w.verdict||w.missedHearing||w.privateHearing!==(a.gate==='private'||a.closing==='private')||withheld(w)&&w.verdict.responds))return false
 // The hearing result records confidence before next-day messages arrive.
 // Asking the public to leave at the end cannot rewrite the earlier pause.
 if(a.finish&&a.pause){
  const changed=a.gate==='public'&&a.closing==='private'
  const couldSpeak=w.verdict.proof&&w.verdict.confidence-Number(changed)>=2&&w.signed.some(id=>memory(w,id).some(x=>x.object==='testimony'))
  if(a.recalled!==!!couldSpeak)return false
 }
 return !a.begin||!w.verdict||!!a.finish||!!w.missedHearing
}

// No name, contents, private handwriting or unverified identity enters the
// next volume. Independent outcomes also keep diverging rewinds distinct.
export function carried(w){
 const a=entry(w)
 if(!a)return
 const voice={}
 if(a.cade)voice.statement=true
 if(a.child)voice.shelter=true
 if(a.call&&!a.child)voice.warned=true
 if(a.test)voice.conduit=true
 if(a.joel)voice.notice=a.publication
 if(a.finish){
  if(a.recalled)voice.corrected=true
  voice.line=a.closing
  voice.review=officeOutcome(w)
 }
 return Object.keys(voice).length?voice:undefined
}
