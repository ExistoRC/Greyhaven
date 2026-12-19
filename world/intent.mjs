// Intent is a suggestion, never an action. A positive match is deliberately
// narrower than the topic matcher used to improvise ordinary conversation.
import {readFileSync} from 'node:fs'
import {lines,menuText} from '../server/voices.mjs'
import {placeOf} from './evolution.mjs'

const chinese=[
 /(?:诺亚)?(?:请|麻烦|劳烦|拜托|我想请)?[你您]?(?:顺道)?(?:帮忙|[帮给替](?:她|玛莎|里德太太))?(?:去|顺道)?(?:找|叫|安排|问问|请)(?:一个人?|个人|个|人|别人)?(?:来|给她|帮她|替她|能)?(?:替班|换班|顶班|代班|[替帮](?:她|玛莎|里德太太)(?:上班|值班|的班)|顶她的班)(?:的人|的|吧|去)?/,
 /(?:(?:别|不用|不要)(?:去|再)?(?:叫|找)(?:人|个)?(?:替班|换班|顶班|代班)了?|(?:别|不要|不用)声张|保密)?(?:请|麻烦)?[你您]?(?:只|就|只要|只需|只用)?(?:悄悄|静悄悄|偷偷|私下|安静地)?(?:[给替](?:她|玛莎|里德太太)(?:悄悄)?)?留(?:下|个|张|一张|下张|下一张)?(?:纸条|便条|字条|条子|通知单|通知|条|单)(?:给(?:她|玛莎|里德太太))?(?:就好|就行|吧|好了|即可|就够了)?|(?:请|千万)?(?:别声张|不要声张|别告诉别人|请保密|替她保密|守口如瓶)/,
 /我?(?:(?:只查|只核|只核对|只看)(?:公账|公帐|公开账目))?我?(?:愿意|答应[你您]?|保证|承诺|一定|绝对|绝)?(?:会?(?:[为替帮][您你])?(?:保密|守密|守口如瓶)|(?:不|不会|不再)(?:(?:写|记|记下|写下|写上|记录|登记|透露|泄露|提及|提|说出|公开)[你您]的?(?:姓名|名字|事|私事|秘密)|把[你您]的?(?:姓名|名字|事|私事|秘密)(?:写进|写入|记入|写在|记在)(?:记录|档案|卷宗|账簿|公账)[里上中]?))/,
 /(?:玛莎|里德太太)?(?:我|我很|实在|真的|非常|很|真是|真|十分)?(?:抱歉|对不起|对不住|向您道歉|向你道歉|向玛莎道歉|道歉|给您赔个不是|给你赔个不是|是我不好)(?:您|你|是我的错|我错了|是我不好|给[你您]添麻烦了|我不该多嘴|我不该多事|我不该替[你您]找人换班)?(?:我?(?:会|保证|一定|答应)?(?:替[你您]保密|保密|不会写进去|不会记下[你您]的名字|不会把[你您]的私?事写进(?:去|卷宗|档案)))?/
]
// "Find cover" or "take her" alone says nothing about a work shift.
// A cancelled search is only actionable if an explicit note follows it.
const shiftSearch=/(?:find|get|ask|arrange) (?:(?:her|martha) (?:a replacement|a substitute|a stand-in|cover)|(?:a replacement|a substitute|a stand-in|cover) for (?:(?:her|martha's) shift|her|martha)|(?:someone|somebody|anyone) to (?:(?:cover|take over|take|work) (?:her|martha's) shift|(?:cover|fill in|stand in) for (?:her|martha)))/
const leaveNote=/(?:just |only )?leave (?:her |martha )?(?:a |the )?(?:notice|note|slip|message)(?: for her| for martha)?(?: quietly| in private| discreetly| please| instead)?/
const patterns={
 'zh-Hans':chinese,'zh-Hant':chinese,
 en:[
  new RegExp('(?:please )?(?:help (?:her |martha )?)?'+shiftSearch.source+'(?: please)?'),
  new RegExp("(?:please )?(?:(?:keep it quiet|don't spread the word|don't tell anyone|be discreet|quietly|(?:don't|do not) "+shiftSearch.source+") )?"+leaveNote.source+"|(?:please )?(?:keep (?:it|this) quiet|keep it to yourself|don't tell anyone)"),
  /(?:i (?:promise |swear )?(?:i )?(?:will not|won't) (?:(?:write|record|publish|mention|use|reveal|print|note|share|write down) your (?:name|story|secret)(?: down)?|put your name (?:down|on (?:the )?record))|(?:i(?:'ll| will| promise to)|i promise i(?:'ll| will)) keep (?:it|this|your name|your secret|your affairs|this matter) (?:private|confidential|secret|to myself|quiet|a secret)|your secret is safe with me)/,
  /(?:(?:i'm |i am |i feel )?(?:so |very |really |truly )?sorry|i (?:sincerely )?apologi[sz]e|forgive me)(?: martha| mrs reed)?(?: for (?:the trouble|what i did|asking around|meddling|interfering)| it was my fault| i'll keep (?:it|this) (?:private|quiet)| i won't (?:write|record|mention) your name)?/
 ],
 de:[
  /(?:bitte )?(?:finde|find|such|suche|besorge|suchen sie|finden sie|besorgen sie) (?:bitte )?(?:ihr |für sie |für martha )?(?:eine[n]? )?(?:ersatz|vertretung|aushilfe)(?: für (?:sie|martha|ihre schicht))?/,
  /(?:bitte )?(?:hinterlass[e]?|hinterlassen sie|lass|lassen sie) (?:ihr )?(?:nur |einfach |still |heimlich )?eine[n]? (?:zettel|nachricht|notiz)(?: da)?/,
  /ich (?:werde (?:ihren|deinen) namen nicht (?:aufschreiben|notieren|nennen)|(?:notiere|nenne|verrate) (?:ihren|deinen) namen nicht|werde schweigen|schweige|behalte (?:das|es) für mich)/,
  /(?:es )?tut mir (?:wirklich |sehr |aufrichtig )?leid|ich entschuldige mich|verzeihen sie mir/
 ],
 es:[
  /(?:por favor )?(?:busca|busque|búscale|búsquele|encuentra|encuentre|consigue|consíguele) (?:un |una )?(?:relevo|sustituta|reemplazo|suplente|alguien que la sustituya)(?: para (?:ella|martha))?/,
  /(?:por favor )?(?:deja|déjale|deje|déjele) (?:solo |simplemente )?(?:un|una|el) (?:aviso|nota|recado)(?: en silencio| discretamente)?/,
  /(?:prometo )?no (?:anotaré|escribiré|diré|revelaré|registraré) (?:su|tu) nombre|guardaré (?:el|su|tu) secreto/,
  /lo (?:siento|lamento)(?: mucho| de veras)?|perdón(?:eme|ame)?|le pido disculpas/
 ],
 fr:[
  /(?:trouve|trouvez|cherche|cherchez)(?:-lui)? (?:une? )?(?:remplaçant[e]?|suppléante|quelqu'un pour la remplacer)(?: pour (?:elle|martha))?/,
  /(?:laisse|laissez)(?:-lui)? (?:juste |seulement |discrètement )?un (?:mot|avis|billet)(?: de passage| discrètement)?/,
  /je (?:n'(?:écrirai|inscrirai|indiquerai) pas (?:votre|ton) nom|ne (?:noterai|révélerai|dirai) pas (?:votre|ton) nom|garderai (?:le|votre|ton) secret|garderai ça pour moi)/,
  /(?:je suis )?(?:vraiment |sincèrement )?désolé[e]?|pardon(?:nez-moi)?|je vous demande pardon/
 ],
 it:[
  /(?:per favore )?(?:trova|trovale|cerca|cercale) (?:una? )?(?:sostituta|sostituto|rimpiazzo|qualcuno che la sostituisca)(?: per lei)?/,
  /(?:lascia|lasciale) (?:solo )?un (?:biglietto|avviso|messaggio)(?: in silenzio)?/,
  /non (?:scriverò|annoterò|rivelerò) il (?:suo|tuo) nome|manterrò il segreto/,
  /mi (?:dispiace|scuso)(?: molto| davvero)?|(?:le )?chiedo scusa|perdonami/
 ],
 pt:[
  /(?:por favor )?(?:arranje|procure|encontre|procura|encontra|arranja) (?:uma? )?(?:substitut[oa]|suplente|alguém para (?:a )?substitu[íi]-?la|alguém para cobrir o turno dela)(?: para ela)?/,
  /(?:deixe|deixa) (?:apenas |só )?um (?:aviso|bilhete|recado)(?: para ela| em silêncio)?/,
  /não (?:vou (?:anotar|escrever|registrar)|anotarei|escreverei|registrarei) (?:o )?(?:seu|teu) nome|guardarei (?:o |seu )?segredo/,
  /(?:eu )?sinto muito|desculp[ae](?:-me)?|peço (?:muitas )?desculpas/
 ],
 ru:[
  /(?:пожалуйста )?(?:найди|найдите|подыщи|подыщите) (?:ей |марте )?(?:замену|подмену|сменщицу)(?: для неё| для нее| для марты)?/,
  /(?:оставь|оставьте) (?:ей )?(?:просто |только |тихо )?(?:записку|извещение|уведомление)(?: молча)?/,
  /я не (?:запишу|укажу|назову|буду записывать) (?:ваше имя|вашего имени|твоё имя|твоего имени)|я сохраню (?:вашу )?тайну/,
  /(?:простите|прости|извините|извини)(?: меня)?|мне (?:очень )?жаль/
 ],
 ja:[
  /(?:彼女の|マーサの|彼女に)?(?:代わりの人|代理|代役|代番|交代要員|代わり)(?:を)?(?:探して|見つけて|手配して)(?:ください|くれ|ほしい)?/,
  /(?:静かに|そっと|黙って)?(?:メモ|置き手紙|不在通知|伝言|書き置き)(?:だけ)?を?(?:残して|置いて)(?:ください|くれ)?/,
  /(?:私は)?(?:あなたの|君の)?お?名前(?:は|を)?(?:絶対に|一切)?(?:書きません|記録しません|記しません|残しません|書かない|伏せます)|秘密は?を?守ります/,
  /(?:本当に|大変)?(?:ごめんなさい|すみません|申し訳ありません|申し訳ございません|申し訳ない)(?:でした)?/
 ],
 ko:[
  /(?:그녀의 |대신 |마사의 )?(?:대타|대신 일할 사람|교대할 사람|대신할 사람)(?:를|을)? ?(?:좀 )?(?:구해|찾아|알아봐) ?(?:줘|주세요|주게|주십시오)/,
  /(?:조용히 )?(?:쪽지|통지서|메모)(?:만|를)? ?(?:남겨|두고 가) ?(?:줘|주세요|주게|주십시오)/,
  /(?:(?:당신의|부인의) )?(?:이름|성함)(?:은|을)? ?(?:절대 |결코 )?(?:적지|기록하지|쓰지) 않겠습니다|비밀을? 지키겠습니다/,
  /(?:정말 |진심으로 )?(?:죄송합니다|미안합니다|미안해요|사과드립니다)/
 ],
 ar:[
  /(?:من فضلك )?(?:ابحث|جد|اعثر) (?:لها )?(?:عن |على )?(?:بديل[ةا]?|من ينوب عنها)(?: لها)?/,
  /(?:من فضلك )?اترك (?:لها )?(?:رسالة|ملاحظة|إشعارا?|ورقة)(?: فقط| بهدوء)?/,
  /لن (?:أكتب|أسجل|أدون|أذكر) اسمك|سأحفظ سرك|سأكتم السر/,
  /(?:أنا )?(?:آسف|آسفة|أعتذر|سامحيني)(?: جدا| بصدق)?/
 ],
 vi:[
  /(?:hãy |giúp )?(?:tìm|kiếm) (?:giúp )?(?:bà ấy |cô ấy )?người (?:đổi ca|thay ca|làm thay|trực thay)(?: cho (?:bà ấy|cô ấy))?/,
  /(?:hãy |chỉ |cứ )?(?:lặng lẽ )?để lại (?:một )?(?:mẩu giấy|giấy báo|lời nhắn)(?: cho bà ấy)?(?: thôi)?/,
  /tôi (?:sẽ )?không (?:ghi|viết|tiết lộ) tên (?:bà|cô|chị)|tôi (?:sẽ )?giữ bí mật/,
  /(?:tôi )?(?:rất |thật lòng )?xin lỗi(?: bà)?/
 ],
 th:[
  /(?:ช่วย|กรุณา)?หา(?:คน|ใคร)(?:มา)?(?:เปลี่ยนกะ|แทน|สลับกะ|ทำงานแทน|เข้ากะแทน)(?:ให้เธอ|เธอ)?(?:หน่อย|ที)?/,
  /(?:แค่|ช่วย)?(?:ทิ้ง|ฝาก|วาง)(?:ข้อความ|โน้ต|ใบแจ้งรับ|จดหมาย)(?:ไว้)?(?:ให้เธอ)?(?:ก็พอ|เงียบๆ)?/,
  /(?:ฉัน|ผม)(?:จะ)?ไม่(?:เขียน|จด|บันทึก|ลง)ชื่อ(?:ของ)?คุณ|(?:ฉัน|ผม)(?:จะ)?เก็บเป็นความลับ/,
  /(?:ฉัน|ผม)?(?:ขอโทษ|ขออภัย)(?:จริงๆ|ด้วย|ครับ|ค่ะ)?/
 ],
 id:[
  /(?:tolong )?(?:cari|carikan|temukan) (?:dia )?(?:orang )?pengganti(?: untuknya| untuk dia| sifnya| untuk martha)?/,
  /(?:tolong )?tinggalkan (?:saja )?(?:sebuah )?(?:catatan|pesan|pemberitahuan)(?: untuknya| saja| diam-diam)?/,
  /(?:saya|aku) tidak (?:akan )?(?:mencatat|menulis|menyebut) nama (?:anda|ibu)|saya akan menjaga rahasia/,
  /(?:saya |aku )?(?:sungguh )?(?:minta maaf|mohon maaf|maaf)(?:kan saya)?/
 ],
 uk:[
  /(?:знайди|знайдіть|підшукай|підшукайте) (?:їй |марті )?(?:заміну|підміну|змінницю)(?: для неї)?/,
  /(?:залиш|залиште) (?:їй )?(?:просто |тільки |лише |тихо )?(?:записку|повідомлення|сповіщення)/,
  /я не (?:запишу|назву|записуватиму) (?:ваше ім'я|вашого імені)|я збережу (?:вашу )?таємницю/,
  /(?:пробачте|вибачте|вибач|пробач)(?: мені)?|(?:щиро )?перепрошую|мені (?:дуже )?шкода/
 ],
 pl:[
  /(?:proszę )?(?:znajdź|znajdźcie|znajdźmy|proszę znaleźć) (?:jej |dla niej )?(?:zastępstwo|zastępczynię|kogoś na zastępstwo)(?: dla niej)?/,
  /(?:proszę )?(?:zostaw|zostawcie|proszę zostawić) (?:jej )?(?:tylko |po prostu )?(?:kartkę|liścik|wiadomość|awizo)/,
  /nie (?:zapiszę|wpiszę|podam) (?:pani |twojego )?(?:nazwiska|imienia)|dochowam tajemnicy/,
  /(?:bardzo |szczerze )?przepraszam(?: panią)?|proszę mi wybaczyć/
 ],
 cs:[
  /(?:prosím )?(?:najdi|najděte|sežeň|sežeňte) (?:jí |pro ni )?(?:náhradu|záskok|někoho na záskok)(?: pro ni)?/,
  /(?:prosím )?(?:nech|nechte|zanech|zanechte) (?:jí )?(?:jen |pouze )?(?:vzkaz|oznámení|lístek)/,
  /(?:vaše |tvoje )?(?:jméno|jméno si) (?:si |nikam )?nezapíšu|nezapíšu (?:si )?vaše jméno|zachovám tajemství/,
  /(?:moc |upřímně )?(?:se omlouvám|omlouvám se)|je mi to (?:moc )?líto/
 ],
 nl:[
  /(?:zoek|vind|regel) (?:voor haar |haar )?(?:een )?(?:invaller|invalster|vervanger|vervangster|vervanging)(?: voor haar)?/,
  /(?:laat|leg) (?:haar )?(?:alleen |gewoon )?een (?:briefje|bericht)(?: voor haar)?(?: achter)?/,
  /ik (?:schrijf|noteer|vermeld) (?:uw|je) naam (?:nergens op|niet op|niet)|ik (?:houd|hou) het geheim/,
  /(?:het )?spijt (?:me|mij)(?: erg| echt)?|sorry|mijn excuses/
 ],
 sv:[
  /(?:hitta|skaffa|ordna) (?:en )?(?:ersättare|vikarie)(?: åt henne| för henne)?/,
  /lämna (?:bara )?(?:ett|en) (?:meddelande|lapp|avi)(?: till henne)?/,
  /jag (?:skriver inte|antecknar inte|ska inte skriva) (?:ner )?(?:ert|ditt) namn|jag håller det hemligt/,
  /jag är (?:verkligen )?ledsen|förlåt(?: mig)?|jag ber om ursäkt/
 ],
 tr:[
  /(?:lütfen )?(?:ona |onun )?(?:yerine geçecek birini|bir yedek|yerine birini|vardiyasını alacak birini) bul(?:un)?/,
  /(?:lütfen )?(?:ona )?(?:sadece |sessizce )?(?:bir )?(?:not|pusula|mesaj) bırak(?:ın)?/,
  /(?:adınızı|isminizi|adını) (?:yazmayacağım|kaydetmeyeceğim|not etmeyeceğim|kayda geçmem)|sırrınızı saklayacağım/,
  /(?:çok |gerçekten )?üzgünüm|özür dilerim|affedin/
 ]
}
const ids=['help','quiet','promise','repair']
const rules=new Map(Object.entries(patterns).map(([code,row])=>[
 code,new Map(row.map((pattern,i)=>[ids[i],new RegExp('^(?:'+pattern.source+')$','u')]))
]))
const forms=new Map()
function translations(code){
 if(!forms.has(code)){
  const file=code==='zh-Hans'?'display-zh-Hans':'runtime/'+code
  const dict=JSON.parse(readFileSync(new URL('../localization/'+file+'.json',import.meta.url),'utf8'))
  forms.set(code,dict)
 }
 return forms.get(code)
}
function normalize(q,code){
 let s=q.normalize('NFKC').toLocaleLowerCase(code).replace(/[’‘]/g,"'").trim().replace(/\s+/g,' ')
 if(code==='ar')s=s.replace(/[\u064b-\u065f\u0670]/g,'')
 return s
}
const folded=new Map('請请 煩烦 勞劳 託托 幫帮 瑪玛 給给 順顺 個个 問问 換换 頂顶 張张 靜静 條条 單单 聲声 說说 訴诉 對对 賬账 帳帐 開开 記记 寫写 錄录 諾诺 會会 證证 願愿 應应 絕绝 為为 錯错 實实 賠赔 紙纸 夠够 來来 別别 亞亚 讓让 擾扰 檔档 進进 該该 洩泄 嗎吗'.split(' ').map(pair=>[...pair]))
function phrase(q,code){
 if(code.startsWith('zh'))q=Array.from(q,c=>folded.get(c)||c).join('')
 q=q.replace(/[,.!。،]+/gu,' ').trim().replace(/\s+/g,' ')
 if(code.startsWith('zh')||code==='ja'||code==='th')q=q.replaceAll(' ','')
 return q
}

// Only unwrap direct requests to the addressee. The entire remainder must
// still parse as one permitted instruction. Keep naked questions intact.
function addressedRequest(text,code){
 if(code.startsWith('zh')){
  const request=text.match(/^(?:诺亚)?(?:请问)?[你您]?(?:能不能|可不可以|能否|能|可以|愿不愿意|愿意)([^?]+?)(?:吗|么)?\??$/u)
  if(request)return request[1]
 }
 if(code==='en'){
  const request=text.match(/^(?:noah )?(?:can|could|would|will) you ([^?]+?)\s*\??$/u)
  return (request?.[1]??text).replace(/\bmrs (?:martha )?reed\b/g,'martha')
 }
 return text
}

export function suggestAction(w,p,q,lang,options){
 if(!Object.hasOwn(patterns,lang)||!['noah','martha'].includes(p?.id)||!options?.length||
    typeof q!=='string'||!q.trim()||q.length>180||w.verdict||w.turn>2||placeOf(w,p)!==w.where)return null
 if(p.id==='martha'&&w.act.pledge)return null
 const text=normalize(q,lang),dict=translations(lang)
 const available=lines(w.act,p.id).filter(x=>ids.includes(x.id)&&options.includes(x.label))
 // Authored options can include additional context beyond the short requests.
 const exact=available.find(x=>text===normalize(x.label,lang)||text===normalize(menuText(x.label),lang)||text===normalize(dict[x.label]||x.label,lang))
 if(exact)return {id:exact.id,label:exact.label}
 const normalized=phrase(text,lang)
 const target=p.id==='noah'?addressedRequest(normalized,lang):normalized
 if(target==='保密'||target==='守密')return null
 const matches=available.filter(x=>rules.get(lang).get(x.id).test(target))
 if(matches.length!==1)return null
 const {id,label}=matches[0]
 return {id,label}
}
