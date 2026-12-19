import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create,questions,command,expose} from '../world/simulation.mjs'
import {dialogueInput,improvise,languages} from '../world/conversation.mjs'
import {suggestAction} from '../world/intent.mjs'
import {lines} from '../server/voices.mjs'
import ui from '../localization/intent.json' with {type:'json'}

// Independent examples, in the order help, quiet, promise, repair, negative.
// The exact menu lines below come from the installed translation dictionaries.
const examples={
 'zh-Hans':['帮她找人换班','悄悄给她留张条','我一定替您保密','是我不好','别叫人替班'],
 'zh-Hant':['幫她找人代班','悄悄給她留張紙條','我保證不記您的名字','很抱歉','別叫人代班'],
 en:['Please find someone to cover her shift.','Just leave her a note.','I won’t write down your name.','I am so sorry.','Do not find someone to cover her shift.'],
 de:['Finden Sie bitte eine Vertretung für sie.','Hinterlassen Sie ihr einen Zettel.','Ich werde Ihren Namen nicht aufschreiben.','Es tut mir sehr leid.','Suchen Sie keine Vertretung.'],
 es:['Busca un relevo para ella.','Déjale una nota.','No escribiré su nombre.','Lo siento mucho.','No le busques un relevo.'],
 fr:['Trouvez-lui une remplaçante.','Laissez-lui un mot.','Je ne noterai pas votre nom.','Je suis désolé.','Ne lui cherchez pas de remplaçante.'],
 it:['Trova una sostituta per lei.','Lasciale un biglietto.','Non scriverò il suo nome.','Mi dispiace.','Non cercarle una sostituta.'],
 pt:['Encontre uma substituta para ela.','Deixe um bilhete.','Não vou anotar seu nome.','Sinto muito.','Não procure uma substituta.'],
 ru:['Найди ей замену.','Оставь ей записку.','Я не запишу ваше имя.','Простите меня.','Не ищи ей замену.'],
 ja:['代番を探してください。','そっとメモを残してください。','お名前は書きません。','ごめんなさい。','代番を探さないでください。'],
 ko:['대타를 구해 주세요.','조용히 쪽지만 남겨 주세요.','이름은 적지 않겠습니다.','미안합니다.','대타를 구하지 마세요.'],
 ar:['ابحث لها عن بديلة.','اترك لها رسالة.','لن أكتب اسمك.','أنا آسف.','لا تبحث لها عن بديلة.'],
 vi:['Tìm người thay ca cho bà ấy.','Để lại lời nhắn.','Tôi sẽ không ghi tên bà.','Tôi xin lỗi.','Đừng tìm người thay ca.'],
 th:['ช่วยหาคนสลับกะให้เธอ','ฝากข้อความไว้','ฉันจะไม่จดชื่อคุณ','ขอโทษด้วย','อย่าหาคนสลับกะ'],
 id:['Tolong carikan pengganti untuknya.','Tinggalkan pesan.','Saya tidak akan menulis nama Anda.','Maafkan saya.','Jangan carikan pengganti.'],
 uk:['Знайдіть їй заміну.','Залиште їй записку.','Я не запишу ваше ім’я.','Вибачте мені.','Не шукайте їй заміну.'],
 pl:['Znajdź jej zastępstwo.','Zostaw jej kartkę.','Nie zapiszę pani nazwiska.','Bardzo przepraszam.','Nie szukaj jej zastępstwa.'],
 cs:['Sežeňte jí záskok.','Nechte jí vzkaz.','Vaše jméno nezapíšu.','Omlouvám se.','Nehledejte jí záskok.'],
 nl:['Zoek een invaller voor haar.','Laat haar een briefje achter.','Ik schrijf uw naam niet op.','Het spijt me.','Zoek geen vervanger voor haar.'],
 sv:['Hitta en ersättare åt henne.','Lämna en lapp.','Jag skriver inte ert namn.','Förlåt mig.','Hitta ingen ersättare åt henne.'],
 tr:['Ona bir yedek bul.','Ona bir not bırak.','Adınızı yazmayacağım.','Özür dilerim.','Onun yerine kimseyi bulma.']
}
// Negative examples for quiet, promise and repair. A refusal to protect a
// name must not be confused with a promise *not* to write that name down.
const refusals={
 'zh-Hans':['别给她留条','我不会替你保密','我没打算道歉'],
 'zh-Hant':['別給她留紙條','我不會替您保密','我才不道歉'],
 en:["Don't leave her a note.","I won't keep it private.","I'm not sorry."],
 de:['Keinen Zettel hinterlassen.','Ich werde nicht schweigen.','Es tut mir nicht leid.'],
 es:['No le dejes una nota.','No guardaré el secreto.','No lo siento.'],
 fr:['Ne lui laissez pas de mot.','Je ne garderai pas le secret.','Je ne suis pas désolé.'],
 it:['Non lasciarle un biglietto.','Non manterrò il segreto.','Non mi dispiace.'],
 pt:['Não deixe um bilhete.','Não guardarei segredo.','Não peço desculpas.'],
 ru:['Не оставляй ей записку.','Я не сохраню вашу тайну.','Мне не жаль.'],
 ja:['メモを残さないで。','秘密は守りません。','謝りません。'],
 ko:['쪽지를 남기지 마세요.','비밀을 지키지 않겠습니다.','사과하지 않겠습니다.'],
 ar:['لا تترك لها رسالة.','لن أحفظ سرك.','لست آسفاً.'],
 vi:['Đừng để lại lời nhắn.','Tôi không giữ bí mật.','Tôi không xin lỗi.'],
 th:['อย่าฝากข้อความไว้','ฉันจะไม่เก็บเป็นความลับ','ฉันไม่ขอโทษ'],
 id:['Jangan tinggalkan pesan.','Saya tidak akan menjaga rahasia.','Saya tidak akan minta maaf.'],
 uk:['Не залишайте їй записку.','Я не збережу вашу таємницю.','Мені не шкода.'],
 pl:['Nie zostawiaj jej kartki.','Nie dochowam tajemnicy.','Nie przeproszę.'],
 cs:['Nenechávejte jí vzkaz.','Nezachovám tajemství.','Neomluvím se.'],
 nl:['Laat geen briefje achter.','Ik houd het niet geheim.','Het spijt me niet.'],
 sv:['Lämna ingen lapp.','Jag håller det inte hemligt.','Jag är inte ledsen.'],
 tr:['Ona not bırakma.','Sırrınızı saklamayacağım.','Üzgün değilim.']
}
const person=(w,id)=>w.people.find(p=>p.id===id)
async function scene(action){
 const w=create()
 await command(w,{type:'go',where:'post'})
 if(action==='repair')await command(w,{type:'talk',id:'noah',text:'她怕误工，能帮她找个替班的吗？'})
 const id=action==='promise'||action==='repair'?'martha':'noah'
 if(id==='martha'){
  await command(w,{type:'advance',choice:0})
  await command(w,{type:'advance',choice:0})
  await command(w,{type:'go',where:action==='repair'?'east':'desk'})
 }
 const p=person(w,id),options=questions(w,p)
 const label=lines(w.act,id).find(x=>x.id===action).label
 assert.ok(options.includes(label))
 return {w,p,options,label}
}
test('21 language keys and eight intent labels are present',()=>{
 assert.deepEqual(Object.keys(ui).sort(),Object.keys(languages).sort())
 assert.deepEqual(Object.keys(examples).sort(),Object.keys(languages).sort())
 for(const row of Object.values(ui)){
  assert.deepEqual(Object.keys(row).sort(),['c_cancel','c_confirm','c_help','c_pending','c_promise','c_quiet','c_repair','c_tip'])
  assert.ok(Object.values(row).every(s=>s.trim().length>0))
 }
})
for(const [i,id] of ['help','quiet','promise','repair'].entries()){
 test(id+' · 21 localized options, 21 paraphrases, 21 questions and 21 off-topic phrases',async()=>{
  const {w,p,options,label}=await scene(id),before=structuredClone(w)
  let calls=0
  for(const [lang,examplesForLang] of Object.entries(examples)){
   const file=lang==='zh-Hans'?'display-zh-Hans':'runtime/'+lang
   const local=JSON.parse(readFileSync(new URL('../localization/'+file+'.json',import.meta.url),'utf8'))
   assert.ok(local[label],lang)
   for(const q of [label,local[label],examplesForLang[i]]){
    const r=await improvise(w,p,q,lang,async()=>{calls++;return 'unexpected'},options)
    assert.deepEqual(r.suggestion,{id,label},lang+' / '+q)
    assert.equal(r.source,'intent')
    assert.equal(r.event,'')
    assert.equal(r.a,ui[lang]['c_'+id])
    assert.equal(r.q,q)
   }
   const refusal=i===0?examplesForLang[4]:refusals[lang][i-1]
   for(const q of [examplesForLang[i].replace(/[。.]$/,'')+'?',refusal,'Bluetooth '+examplesForLang[i]]){
    assert.equal(suggestAction(w,p,q,lang,options),null,lang+' / '+q)
   }
  }
  assert.equal(calls,0)
  assert.deepEqual(w,before)
 })
}
test('direct polite requests to Noah suggest a shift swap but never send him before confirmation',async()=>{
 const {w,p,options,label}=await scene('help')
 const prompts={
  'zh-Hans':['你能不能帮里德太太找个人替她上班？','你能帮里德太太找人换班吗？','能不能帮她找个人顶班？',
   '诺亚，请问您可不可以帮她找一个人替她上班？'],
  'zh-Hant':['你能不能幫里德太太找個人替她上班？','你能幫里德太太找人換班嗎？','能不能幫她找個人頂班？',
   '諾亞，您能否幫瑪莎找個人代班？'],
  en:['Can you find someone to cover her shift?', 'Could you please find someone to cover Mrs. Reed’s shift?',
   'Noah, would you help Mrs Reed find someone to cover for her?', 'Will you ask someone to take over her shift?']
 }
 for(const [lang,examples] of Object.entries(prompts)){
  for(const text of examples){
   assert.equal(suggestAction(w,p,text,lang,[]),null)
   assert.deepEqual(suggestAction(w,p,text,lang,options),{id:'help',label},text)
   await command(w,{type:'talk',id:p.id,text,lang,free:true})
   const draft=expose(w).suggestion
   assert.equal(draft?.id,'help',text)
   assert.equal(w.act.request,'none')
   await command(w,{type:'cancel',id:p.id,token:draft.token})
   assert.equal(w.act.request,'none')
  }
 }
 const nonRequests={
  'zh-Hans':['她是不是怕误工？','你是不是想帮里德太太找人换班？','如果你能帮她找人换班呢？',
   '你能不能别帮里德太太找人换班？','你能帮里德太太找人换班吗？我只是在举例。','她问“能不能帮她找个人顶班？”',
   '你能不能帮她找人换班，顺便告诉记者？','能不能不找人替她上班？','你能告诉我她为什么怕误工吗？'],
  'zh-Hant':['你是不是想幫她找人換班？','你能不能別幫她找人換班？','假如你能幫她找個人代班呢？',
   '「你能幫里德太太找人換班嗎？」','能不能告訴我她是否怕誤工？'],
  en:['Does she worry about missing work?','Are you trying to find someone to cover her shift?',
   'Could you not find someone to cover her shift?','If you could find someone to cover her shift?',
   'He asked, “Can you find someone to cover her shift?”','Can you tell me if she needs a replacement?',
   'Can you find someone to cover her shift or leave a note?','Can you find someone to cover my shift?']
 }
 for(const [lang,examples] of Object.entries(nonRequests)){
  for(const text of examples)assert.equal(suggestAction(w,p,text,lang,options),null,text)
 }
})
test('a suggestion requires its exact available action and a present speaker',async()=>{
 const {w,p,label,options}=await scene('help')
 assert.equal(suggestAction(w,p,label,'en',[]),null)
 assert.equal(suggestAction(w,p,label,'en',options.filter(x=>x!==label)),null)
 assert.equal(suggestAction(w,p,label,'en',options)?.id,'help')
 assert.equal(suggestAction(w,p,label,'../../data',options),null)
 assert.equal(suggestAction(w,person(w,'elaine'),label,'en',options),null)
 await command(w,{type:'go',where:'east'})
 assert.equal(suggestAction(w,p,label,'en',options),null)
 await command(w,{type:'advance',choice:0})
 await command(w,{type:'advance',choice:0})
 await command(w,{type:'go',where:'post'})
 assert.equal(suggestAction(w,p,label,'en',options),null)
})
test('directives, refusals, speculation and changing one’s mind stay distinct',async()=>{
 const {w,p,options}=await scene('help')
 const find=q=>suggestAction(w,p,q,'zh-Hans',options)?.id
 for(const q of ['别帮她找人换班','别叫人替班','不要去给她留条','找人','换班','保密','她是不是怕误工','找人顶班？',
  '她说“帮她找人换班”','如果帮她找人换班','帮她找人换班，或者留张条','教派里这根红线有什么用？','帮她找人换班，再帮我修电脑']){
  assert.equal(find(q),undefined,q)
 }
 for(const q of ['帮她找个替班','帮她找人换班','替玛莎找人顶班','给她找个代班的'])assert.equal(find(q),'help',q)
 await command(w,{type:'talk',id:p.id,text:'她怕误工，能帮她找个替班的吗？'})
 assert.equal(w.act.request,'help')
 for(const q of ['别声张，给她留张条','别找人换班了，留张便条就好','请给她留个字条'])assert.equal(find(q),'quiet',q)
 assert.equal(w.act.request,'help')
})
test('a declined proposal stays out of model history and has no persistent effect',async()=>{
 const {w,p,options,label}=await scene('promise')
 const t=await improvise(w,p,'我保证替你保密','zh-Hans',undefined,options)
 assert.equal(t.suggestion.id,'promise')
 delete t.suggestion
 w.chat.push(t)
 const ctx=dialogueInput(w,p,'笔迹呢？','zh-Hans','local')
 assert.deepEqual(ctx.conversation,[])
 assert.doesNotMatch(ctx.facts.join(''),/弯钩/)
 assert.equal(w.act.pledge,false)
 for(const q of ['保密','保密吗？','我不保证保密','我不会替你保密','别告诉我秘密','我很抱歉','我没有说过我替你保密']){
  assert.equal(suggestAction(w,p,q,'zh-Hans',options),null,q)
 }
 await command(w,{type:'talk',id:p.id,text:label})
 assert.equal(w.act.pledge,true)
 assert.equal(suggestAction(w,p,t.q,'zh-Hans',options),null)
})
test('a non-request may call the model but cannot commission the postman',async()=>{
 const {w,p,options}=await scene('help')
 for(const [lang,q,reply] of [
  ['zh-Hans','她是不是怕误工？','她怕扣工钱。我这就去给她找个替班。'],
  ['en','Does she worry about her shift?', "She does. I'll find her a replacement."]
 ]){
  const r=await improvise(w,p,q,lang,async()=>reply,options)
  assert.equal(r.suggestion,undefined)
  assert.equal(r.source,'live')
  assert.doesNotMatch(r.a,/替班|replacement/)
 }
 assert.equal(w.act.request,'none')
})
test('21 languages × 4 confirmations produce the same action as the original button, exactly once',async()=>{
 for(const [i,id] of ['help','quiet','promise','repair'].entries()){
  const {w:before,p,label}=await scene(id)
  const expected=structuredClone(before)
  await command(expected,{type:'talk',id:p.id,free:false,text:label})
  assert.equal(expected.act.talk.at(-1)?.intent,id)
  if(i<2)assert.equal(expected.act.request,id)
  else assert.equal(expected.act.pledge,true)
  for(const [lang,row] of Object.entries(examples)){
   const w=structuredClone(before), actorId=p.id
   await command(w,{type:'talk',free:true,id:actorId,text:row[i],lang})
   const draft=expose(w).suggestion
   assert.equal(draft?.id,id,lang+' / '+row[i])
   assert.equal(draft.actorId,actorId)
   assert.equal(draft.label,label)
   assert.ok(draft.token)
   assert.deepEqual(w.act,before.act)
   assert.equal(person(w,actorId).trust,p.trust)
   assert.equal(w.chat.at(-1).suggestion,undefined)
   const confirm={type:'confirm',id:actorId,token:draft.token}
   await command(w,confirm)
   assert.equal(expose(w).suggestion,null)
   assert.deepEqual(w.act,expected.act)
   assert.deepEqual(w.events,expected.events)
   assert.equal(person(w,actorId).trust,person(expected,actorId).trust)
   await assert.rejects(command(w,confirm))
   assert.deepEqual(w.act,expected.act)
  }
 }
})
test('cancelling, reloading, changing areas or advancing invalidates a proposal',async()=>{
 for(const next of ['cancel','load','go','advance']){
  const {w,p,label}=await scene('help')
  await command(w,{type:'talk',free:true,id:p.id,text:label,lang:'zh-Hans'})
  const {token}=expose(w).suggestion
  const input={type:'confirm',id:p.id,token}
  const state=next==='load'?JSON.parse(JSON.stringify(w)):w
  if(next!=='load')await command(state,{...input,type:next,choice:0,where:'desk'})
  assert.equal(expose(state).suggestion,null)
  await assert.rejects(command(state,input))
  assert.equal(state.act.request,'none')
  assert.equal(state.chat.at(-1).source,'intent')
 }
})
test('a second confirmed request to leave a note replaces the search before delivery',async()=>{
 const {w,p}=await scene('help')
 await command(w,{type:'advance',choice:0})
 await command(w,{type:'go',where:'east'})
 for(const q of ['帮她找人换班','别找人换班了，留张纸条就好']){
  await command(w,{type:'talk',free:true,id:p.id,text:q,lang:'zh-Hans'})
  await command(w,{type:'confirm',id:p.id,token:expose(w).suggestion.token})
 }
 assert.equal(w.act.request,'quiet')
 await command(w,{type:'advance',choice:0})
 assert.equal(w.act.gossip,false)
 assert.equal(w.act.delivery,'accepted')
})
test('changing a confirmed search to a discreet note requires a positive second instruction',async()=>{
 const {w:before,p}=await scene('help')
 await command(before,{type:'talk',id:p.id,text:'她怕误工，能帮她找个替班的吗？'})
 for(const [lang,stop,change] of [
  ['zh-Hans','别找人换班','别找人换班，给里德太太留张条就好'],
  ['zh-Hant','別找人換班','別找人換班，給里德太太留張紙條就好。'],
  ['en',"Don't find anyone to cover her shift.",'Don’t find anyone to cover her shift. Just leave her a note.'],
  ['en','Do not find a replacement for Mrs. Reed.','Do not find a replacement for Mrs. Reed. Leave a note instead.']
 ]){
  const w=structuredClone(before)
  const ask=text=>command(w,{type:'talk',id:p.id,lang,free:true,text})
  await ask(stop)
  assert.equal(expose(w).suggestion,null,stop)
  await ask(change)
  const draft=expose(w).suggestion
  assert.equal(draft?.id,'quiet',change)
  assert.equal(w.act.request,'help')
  await command(w,{type:'confirm',id:p.id,token:draft.token})
  assert.equal(w.act.request,'quiet')
  await command(w,{type:'advance',choice:0})
  await command(w,{type:'advance',choice:0})
  assert.equal(w.act.delivery,'accepted')
 }
})
test('English shift requests identify the work or the person to cover',async()=>{
 const {w,p,options}=await scene('help')
 const match=q=>suggestAction(w,p,q,'en',options)
 for(const q of ['Can you find someone to take her?', 'Can you ask someone to take her?', 'Can you find cover?',
  'Can you find someone to work?', 'Get a replacement.', 'Can you find someone to cover my shift?',
  "Don't find anyone to cover her shift and don't leave a note."]){
  assert.equal(match(q),null,q)
 }
 for(const q of ['Find someone to take her shift.', 'Find a replacement for Mrs Reed.',
  'Could you find someone to fill in for her?', 'Find cover for Martha.']){
  assert.equal(match(q)?.id,'help',q)
 }
 assert.equal(suggestAction(w,p,'你能给里德太太留张字条吗？','zh-Hans',options)?.id,'quiet')
})
test('declining to write down a name is a prospective pledge, never a refusal to keep a secret',async()=>{
 const {w:before,p}=await scene('promise')
 for(const [lang,q,opposite] of [
  ['zh-Hans','我不会把您的名字写进记录。','我不会替你保密。'],
  ['zh-Hans','我保证不会把您的事写进档案。','我不保证不会把您的事写进档案。'],
  ['zh-Hant','我不會把您的姓名寫進檔案。','我不會替你保密。'],
  ['en','I won’t put your name down.',"I won't keep your secret."],
  ['en','I will not put your name on the record.',"I can't promise I won't put your name down."]
 ]){
  const w=structuredClone(before)
  const ask=text=>command(w,{type:'talk',id:p.id,lang,free:true,text})
  await ask(opposite)
  assert.equal(expose(w).suggestion,null,opposite)
  await ask(q)
  const draft=expose(w).suggestion
  assert.equal(draft?.id,'promise',q)
  assert.equal(w.act.pledge,false)
  await command(w,{type:'confirm',id:p.id,token:draft.token})
  assert.equal(w.act.pledge,true)
 }
})
