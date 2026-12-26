import {readFileSync,writeFileSync} from 'node:fs'
import {buildData} from './fixtures.mjs'
import {create} from './game.mjs'
const file=p=>new URL(p,import.meta.url)
const source=readFileSync(file('study.html'),'utf8')
const rules='const game=('+create.toString()+')('+JSON.stringify(buildData()).replaceAll('<','\\u003c')+')'
const html=source.replace('/*MODEL*/',()=>rules)
new Function(html.split('<script>')[1].split('</script>')[0])
writeFileSync(file('../../docs/gameplay/twenty-nine-seconds.html'),html)
console.log('已生成三十日独立推演',Buffer.byteLength(html),'字节')

