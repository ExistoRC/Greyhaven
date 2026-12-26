import {runVote} from '../event-model/ballot.mjs'

// 本场作者假定。谁有票按五个班核，四人旧题只借相互听见的顺序。
// 时间分开求值。事后拿到的答复不会回填会前的票。
export const options=[
 ['slips','按旧例新剪的长短两条已经送到',true],
 ['read','有人在场念清两条各做什么',false],
 ['free','海蒂的送衣差事有人接走',false],
 ['heard','蓓丝能听清海蒂的承诺',true],
 ['dor','多萝西娅出席短会和表决',true],
 ['nelly','内莉到场',true],['luke','卢克到场',true],
 ['barn','巴纳比到场',true],['walt','沃尔特到场',true],
 ['ask','落选后凯德仍想私下请人',true],
 ['fare','私人车钱确实交到跑腿人手里',true],
 ['runner','有人愿意并能替这一路带话',true],
 ['home','里奇太太在家，能亲自应门',true],
 ['chair','她预先请的同伴已在台阶上等她',false],
 ['second','她今晚愿意替邻居坐一会儿',true],
 ['back','带话人把原话送回委托者手里',true]
]
export const defaults=Object.fromEntries(options.map(([k,,v])=>[k,v]))
export const cases=[
 ['一张长，一张短',{}],
 ['内莉亲耳听清',{read:true}],
 ['送衣的人换了',{free:true}],
 ['蓓丝没听见',{free:true,heard:false}],
 ['只有口头保证',{slips:false,free:true,read:true}],
 ['两个赞成，一人反对',{dor:false,nelly:false}],
 ['只剩一位肯出钱的父亲',{runner:false}],
 ['没有私费车钱',{fare:false}],
 ['老人决定收手',{ask:false}],
 ['台阶上的空椅子',{read:true,home:false,chair:true}],
 ['只答应陪邻居',{free:true,chair:true}],
 ['她今天也会累',{free:true,chair:true,second:false}],
 ['消息没有带回去',{read:true,chair:true,back:false}],
 ['正当邀请仍被拒绝',{read:true,free:true,second:false}]
]
export function council(input={}){
 const p={...defaults,...input}
 const attendance=[...(p.dor?['多萝西娅']:[]),...(p.free?['甲']:[]),'乙','丙']
 const relay=runVote({attendance,blocked:p.heard?[]:[['甲','乙']],ballots:[]})
 const callers=relay.spoken.map(id=>({甲:'海蒂',乙:'蓓丝',丙:'玛蒂'})[id]||id)
 const full=callers.length===4
 const votes=[]
 const add=(key,id,who,choice,why)=>votes.push({id,who,choice:p[key]?choice:'缺席',why:p[key]?why:'没有交票。该班仍在册。'})
 add('dor','dor','多萝西娅',p.slips&&full?'赞成':'反对',!p.slips?'我见过一句话是怎样被抄成另一句话的。':full?'有分开的纸，也有人肯帮我逐户问。':'我一个人到不了每一户。')
 add('nelly','b0819','内莉',!p.slips?'反对':p.read?'赞成':'弃权',!p.slips?'纸收回去就又成一张了。':p.read?'我一摸就知道哪张能收下。':'我摸得出哪张长。长的是哪一件事？')
 add('luke','b0706','卢克','赞成','总好过谁也不知道，半夜是哪一个来敲的门。')
 add('barn','b1222','巴纳比','反对','我还没死。轮不着他们家里人。')
 add('walt','b0764','沃尔特','赞成','好让我早些跟车夫说，明天得走几条街。')
 const n=choice=>votes.filter(v=>v.choice===choice).length
 return {callers,votes,yes:n('赞成'),no:n('反对'),absent:n('缺席'),abstain:n('弃权'),passed:n('赞成')>=3}
}

export function visit(result,input={}){
 const p={...defaults,...input}
 // 这里只跟受托送达里奇家的一趟。私人钱取自凯德，公邀另有已到手的私募路费。
 const privateTrip=!result.passed&&p.ask&&p.fare
 const sent=(result.passed||privateTrip)&&p.runner
 const channel=!sent?'未出门':result.passed?'五班公邀':'凯德私请'
 const met=sent&&p.home
 const companion=met&&p.chair&&p.second
 const refusal=met
 const answer=!met?'尚未问到':companion?'不接班，愿陪邻居':'不接班'
 const reported=met&&p.back
 const to=reported?(result.passed?'当值收件人':'凯德本人'):'无人'
 const trace=!result.passed&&!p.ask?'老人没再开口。':!result.passed&&!p.fare?'有意托人，车钱没送来。':!p.runner?'这一趟找不到肯带话的人。':result.passed?'会名送出，私募付路费。':'凯德出自己的车钱，只许用私名。'
 return {privateTrip,channel,sent,met,companion,refusal,answer,reported,to,trace,
   known:reported?answer:'没有收到本人答复',consent:false,joined:false}
}
export function play(input={}){
 const meeting=council(input)
 return {meeting,door:visit(meeting,input)}
}
