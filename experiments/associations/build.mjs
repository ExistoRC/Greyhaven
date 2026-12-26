import {offline} from './desks.mjs'
import {readFile,writeFile} from 'node:fs/promises'
const file=async path=>readFile(new URL(path,import.meta.url),'utf8')
const html=(await file('study.html')).replace('/*RULES*/',offline)
new Function(html.split('<script>')[1].split('</script>')[0])
await writeFile(new URL('../../docs/gameplay/tenth-table.html',import.meta.url),html)
console.log('已生成《第十张桌》',Buffer.byteLength(html),'字节')

