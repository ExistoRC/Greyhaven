import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {editionId,openEdition} from '../world/volume.mjs'

function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'greyhaven-test-'))
 const running=new Set()
 t.after(()=>{
  for(const db of running)if(db.isOpen)db.close()
  rmSync(dir,{recursive:true,force:true})
 })
 const open=()=>{
  const vol=openEdition(dir)
  running.add(vol.db)
  return vol
 }
 return {open,original:join(dir,'greyhaven-margin-4.db'),copy:join(dir,'greyhaven-margin-4.backup.db')}
}
const create='CREATE TABLE watch_bookmarks(content); INSERT INTO watch_bookmarks VALUES(1)'
const value=db=>db.prepare('SELECT content FROM watch_bookmarks').get().content
test('两个安装目录的值房不能误认成同一套存档',()=>{
 assert.notEqual(editionId('one'),editionId('two'))
 assert.equal(editionId('one'),editionId('one'))
})
test('手动留页后更新独立卷，重启时优先使用原卷',t=>{
 const {open,copy}=fixture(t)
 const a=open()
 assert.ok(!a.recovered)
 a.db.exec(create)
 assert.equal(a.checkpoint(),true)
 assert.ok(existsSync(copy))
 a.db.exec('UPDATE watch_bookmarks SET content=2')
 assert.equal(a.checkpoint(),true)
 a.db.exec('UPDATE watch_bookmarks SET content=3')
 a.db.close()
 const b=open()
 assert.ok(!b.recovered)
 assert.equal(value(b.db),3)
})
test('仅有续篇手动存档时生成独立备份。主文件缺失时不初始化空卷',t=>{
 const {open,original,copy}=fixture(t)
 const a=open()
 a.db.exec('CREATE TABLE watch_bookmarks(content); CREATE TABLE continuation_pages(manual); INSERT INTO continuation_pages VALUES(19)')
 assert.ok(a.checkpoint())
 const saved=readFileSync(copy)
 a.db.close()
 rmSync(original)
 const b=open()
 assert.ok(b.recovered)
 assert.equal(b.db.prepare('SELECT manual FROM continuation_pages').get().manual,19)
 assert.deepEqual(readFileSync(copy),saved)
})
test('主文件物理损坏时另起恢复卷，保留原文件和后续游玩记录',t=>{
 const {open,original}=fixture(t)
 const v=open()
 v.db.exec(create)
 assert.ok(v.checkpoint())
 v.db.close()
 writeFileSync(original,'invalid header in test')
 const b=open()
 assert.ok(b.recovered)
 assert.equal(value(b.db),1)
 b.db.exec('UPDATE watch_bookmarks SET content=5')
 b.db.close()
 const c=open()
 assert.equal(value(c.db),5)
 assert.equal(readFileSync(original,'utf8'),'invalid header in test')
})
test('快照失败保留旧备份，无健康备份时拒绝覆盖损坏的原文件',t=>{
 const {open,original,copy}=fixture(t)
 const a=open()
 a.db.exec(create)
 assert.ok(a.checkpoint())
 const first=readFileSync(copy)
 a.db.exec('DELETE FROM watch_bookmarks')
 assert.equal(a.checkpoint(),false)
 assert.deepEqual(readFileSync(copy),first)
 a.db.close()
 writeFileSync(original,'broken')
 writeFileSync(copy,'broken too')
 assert.throws(open)
 assert.equal(readFileSync(original,'utf8'),'broken')
})
