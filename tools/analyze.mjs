import {readFile,stat} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createTimestride} from '../web/timestride.mjs'
const api=await createTimestride(await readFile(new URL('../web/timestride.wasm',import.meta.url)))

export function run({window,intervals}){
  function pair(row){
    if(!Array.isArray(row)||row.length!==2)throw TypeError('Expected [start,end]')
    const times=row.map(v=>api.parse(v).epochMs)
    if(times[1]<=times[0])throw RangeError('End must follow start')
    return times
  }
  const [originMs,end]=pair(window)
  function relative(t){
    const value=t-originMs
    if(value< -2147483648||value>2147483647)throw RangeError('Use a shorter reporting window for int32 milliseconds')
    return value
  }
  if(!Array.isArray(intervals))throw TypeError('Supply intervals')
  return {originMs,window:[0,relative(end)],intervals:intervals.map(s=>pair(s).map(relative)).sort((a,b)=>a[0]-b[0])}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const [source,...options]=process.argv.slice(2)
    if(!source)throw Error('Usage: node tools/analyze.mjs INPUT ')
    const info=await stat(source)
    if(!info.isFile()||info.size>8*1024*1024)throw Error('Expected a regular file within the size limit')
    const raw=await readFile(source)
    if(raw.length>8*1024*1024)throw Error('File grew beyond the size limit')
    const input=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw))
    console.log(JSON.stringify(run(input,...options)))
  }catch(error){
    console.error(error.message)
    process.exitCode=1
  }
}
