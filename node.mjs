import {readFile} from 'node:fs/promises'
import {createTimestride} from './web/timestride.mjs'
export {createTimestride}
export async function load(){
  return createTimestride(await readFile(new URL('./web/timestride.wasm',import.meta.url)))
}

// A rejected record cannot change the line number or contents of the next batch.
export async function* incidents(chunks,{batchSize=256,maxLineBytes=65536}={}){
  if(!Number.isInteger(batchSize)||batchSize<1||batchSize>4096||
    !Number.isInteger(maxLineBytes)||maxLineBytes<1||maxLineBytes>1048576)
    throw RangeError('Invalid import limits')
  const api=await load(),decoder=new TextDecoder('utf-8',{fatal:true})
  const line=new Uint8Array(maxLineBytes)
  let size=0,number=0,batch=[],overflow=false
  function finish(){
    const record={line:++number}
    try{
      if(overflow)return {...record,error:'line too long'}
      let row
      try{row=JSON.parse(decoder.decode(line.subarray(0,size)))}
      catch{return {...record,error:'invalid UTF-8 or JSON'}}
      let start,end
      try{
        start=api.parse(row.start).epochMs
        end=api.parse(row.end).epochMs
      }catch{return {...record,error:'invalid timestamp'}}
      return end<=start?{...record,error:'end must follow start'}:{...record,start,end}
    }finally{overflow=false;size=0}
  }
  for await(const chunk of chunks){
    if(!(chunk instanceof Uint8Array))throw TypeError('Expected byte chunks')
    for(const b of chunk){
      if(b===10){
        batch.push(finish())
        if(batch.length===batchSize){yield batch;batch=[]}
      }else if(size===maxLineBytes)overflow=true
      else line[size++]=b
    }
  }
  if(size||overflow)batch.push(finish())
  if(batch.length)yield batch
}
