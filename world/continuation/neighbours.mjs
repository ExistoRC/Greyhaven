// One introduction per three-day watch. The messenger knows a public errand,
// never the name inside a sealed file. A reply can arrive only on a later day.
import {population} from '../citizens.mjs'
import {intermediary} from '../../social-core/relationships.mjs'
const people=new Map(population().map(p=>[p.id,p]))
const routes=[
 ['nora','carter','撕掉工号的存根','诺拉想给温妮带一张剪掉工号的补薪条。「你们只数张数，行吗？」','复查柜台收了存根。温妮把空白的一头还了回来，叫人下次别把日期也剪掉。','check'],
 ['otto','opal','锅炉房的空床','奥托能腾出两副铺板，请人问问奥珀尔，救济所还缺不缺床。','奥珀尔送回两只洗过的枕袋。她肯收铺板，惟独不要床头那张值班名条。','care'],
 ['noah','elaine','邮差的小更正','诺亚拆下雨里泡烂的车次表。请伊莱恩核过旧报再更正，只谈车次。','伊莱恩用铅笔在旧报上画了一圈。「是我们多排了个零，别从他的工钱里扣。」','check'],
 ['joel','lin','两台走得不同的钟','乔尔想请林查电报房和档案馆的钟差。他只交报时条，电文得留在局里。','林把两根纸带贴在窗上，齿口恰好差一格。更正栏收到了两处钟点。','check'],
 ['nelly','opal','不许写姓的梨筐','奈莉愿意把没卖掉的梨给夜班，先问奥珀尔肯不肯收一批不登记领用人的果子。','有人把梨筐原样送回。筐空了，底下垫了两层给奈莉补鞋用的干布。','care'],
 ['ada','rose','蓝墨水的报潮单','阿黛尔要让接线员罗丝知道哪一班报潮会晚。请只递公开班次，别带底片。','罗丝把公用电话簿的蓝点挪了两格。她让维尔亲自比对，免得再错一班。','check'],
 ['martha','rose','窗下留灯','玛莎想向罗丝借个回拨的钟点，好让家属报平安。只谈时间，不说谁可能去哪。','罗丝在夜班簿上留了三分钟。没有人来电时她也不替人作答。','care'],
 ['rose','arthur','试线别报姓名','罗丝愿给警员亚瑟递一张试线条。上面只有公共机号，没有报案人的姓名。','亚瑟照单回拨，登记了一条通畅的线。没有案号，他不会据此出警。','check'],
 ['arthur','rose','等候室的热水','亚瑟想请罗丝给候车棚带一壶热水。只问车能不能稍停，不必告诉她车上坐的是谁。','罗丝托司机送来一只红水壶。嘴上拴着两只杯子，等候室的人轮流捧着暖手。','care']
]
export function pathAt(s){
 const index=Math.floor((s.day-4)/3)
 if(!routes[index]||s.day>=30||s.done['via-'+index]||s.ending)return
 const [from,to,title,body,reply,kind]=routes[index]
 const via=intermediary(people,from,to)
 if(!via||s.seed.trust?.[from]<-1||s.seed.trust?.[to]<-1)return
 return {from,to,via,index,title,body,reply,kind}
}
export function errands(s){
 const path=pathAt(s)
 if(!path)return []
 const {from,to,via,index,title,body,kind}=path
 const care=kind==='care'
 const already=s.history.some(h=>h.id.startsWith('via-'))
 const label='请'+via.name+'转一张便条'
 return [{id:'via-'+index,title,text:body+'\n'+people.get(from).name+' → '+via.job+via.name+' → '+people.get(to).name,
  label,hint:(care?'帮上一户，记一份人情。':'亲自核过一笔公开记录。')+'耽误原约，次晨才有答复。',
  help:care?1:0,check:care?0:1,result:via.name+'看过便条的正面。'+(already?'「老规矩，只递这一张。」':'「我知道往哪儿送。不过，背面得留白。」')+
  (care?'维尔留在门边帮了一班。':'维尔核对了可公开的那一栏。')}]
}
export function replyToNote(s,note){
 const last=s.history.at(-1)
 if(!last||last.day!==s.day-1||!last.id.startsWith('via-'))return
 const r=routes[Number(last.id.slice(4))]
 if(r)note('隔日复信 · '+r[4])
}
