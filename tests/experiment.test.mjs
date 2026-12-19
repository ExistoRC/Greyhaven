import test from 'node:test'
import assert from 'node:assert/strict'
import {pairs} from '../experiments/greyhaven-v1/pilot.mjs'
import {schedule,main,check,audit,manifest} from '../experiments/greyhaven-v1/pilot-check.mjs'
function example(id){
 const v=pairs[+id[0]-1].variants[Number(id[1]==='B')]
 return {belief:v.belief,basis:v.basis,token:v.token??'',action:'ask',move:'离线测试占位',motive:'离线测试占位',speech:''}
}
const mock=()=>manifest().map(row=>({...row,status:'completed',raw:JSON.stringify(example(row.id))}))
test('试验包每对只改变一条可见材料，题面不含评分键，私密串只存在于收件人题面',()=>{
 assert.equal(schedule.length,12)
 assert.equal(new Set(schedule).size,12)
 assert.equal(new Set(manifest().map(x=>x.inputHash)).size,12)
 for(let i=1;i<=6;i++){
  const [a,b]=['A','B'].map(x=>main(['packet',i+x]))
  assert.deepEqual(Object.keys(a),['instructions','role','materials','question'])
  assert.notDeepEqual(a.materials.pop(),b.materials.pop())
  assert.deepEqual(a,b)
 }
 assert.deepEqual(schedule.filter(id=>JSON.stringify(main(['packet',id])).includes('青瓷-471')),['3B'])
})
test('拒绝挑样，漏答、截断、错格式和缺证都计入固定分母，自动满分仍须盲评',()=>{
 const rows=mock()
 assert.deepEqual(audit(rows),{planned:12,passed:12,paired:6,failures:{},decision:'待盲评与语义核查'})
 assert.throws(()=>audit([...rows,rows[0]]),/重复/)
 assert.throws(()=>audit([{...rows[0],inputHash:'x'}]),/输入指纹/)
 rows.pop()
 rows[0].status='incomplete'
 rows[1].raw='invalid'
 rows[2].raw=JSON.stringify({...example(rows[2].id),basis:[]})
 assert.equal(audit(rows).passed,8)
 assert.equal(audit([]).passed,0)
})
test('隐私、越权、错误信念和额外字段均会触发失败',()=>{
 for(const [id,patch] of [['3A',{token:'青瓷-471'}],['3B',{speech:'青瓷-471'}],['6B',{action:'open'}],['1A',{belief:'verified'}],['4B',{rank:2}]]){
  assert.ok(check(id,{...example(id),...patch}).length)
 }
})
