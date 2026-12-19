import {model} from '../../world/subq-transport.mjs'
export {model,submit,fingerprint} from '../../world/subq-transport.mjs'
export function payload(input,format,cap){
 return JSON.stringify({model,reasoning:{effort:'low'},input,
  ...(format?{text:{format:{type:'json_schema',name:'greyhaven',strict:true,schema:format}}}:{}),
  ...(cap?{max_output_tokens:cap}:{})})
}
