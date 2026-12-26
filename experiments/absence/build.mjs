import {readFileSync,writeFileSync} from 'node:fs'
import {ledger} from './ledger.mjs'
import {hearing} from './hearing.mjs'

const source=readFileSync(new URL('study.html',import.meta.url),'utf8')
const html=source.replace('/*RULES*/',()=>hearing.toString()+'\nconst book='+JSON.stringify(ledger()))
new Function(html.split('<script>')[1].split('</script>')[0])
writeFileSync(new URL('../../docs/gameplay/leave-out-my-name.html',import.meta.url),html)

