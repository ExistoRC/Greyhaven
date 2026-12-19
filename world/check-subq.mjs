import {checkArchive} from './subq.mjs'
try{
 const receipt=await checkArchive()
 console.log('SubQ 核对通过。',JSON.stringify(receipt,null,2))
}catch(e){
 console.error('核对未通过。'+e.message)
 process.exitCode=1
}
