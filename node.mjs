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
      const field=x=>typeof x==='string'&&x.length<=29?x:null
      return {...record,start:field(row?.start),end:field(row?.end)}
    }finally{overflow=false;size=0}
  }
  function convert(rows){
    const endpoints=api.parseMany(rows.flatMap(r=>[r.start,r.end]))
    return rows.map((row,i)=>{
      if(row.error)return row
      const start=endpoints[2*i]?.epochMs,end=endpoints[2*i+1]?.epochMs
      const line=row.line
      if(start===undefined||end===undefined)return {line,error:'invalid timestamp'}
      return end<=start?{line,error:'end must follow start'}:{line,start,end}
    })
  }
  for await(const chunk of chunks){
    if(!(chunk instanceof Uint8Array))throw TypeError('Expected byte chunks')
    for(const b of chunk){
      if(b===10){
        batch.push(finish())
        if(batch.length===batchSize){yield convert(batch);batch=[]}
      }else if(size===maxLineBytes)overflow=true
      else line[size++]=b
    }
  }
  if(size||overflow)batch.push(finish())
  if(batch.length)yield convert(batch)
}
