// Typed-array adapter for the same Blood exports used by native callers.
export async function createTimestride(source = new URL('./timestride.wasm', import.meta.url)) {
  if (source instanceof URL || typeof source === 'string') {
    const response = await fetch(source)
    if (!response.ok) throw Error('Failed to load Timestride: ' + response.status)
    source = await response.arrayBuffer()
  }
  const wasm = await WebAssembly.instantiate(source)
  const e=(wasm.instance ?? wasm).exports
  e.__wasm_call_ctors?.()
  function withMemory(size,fn) {
    if(size>128*1024*1024)throw RangeError('Maximum scratch space is 128 MiB')
    const ptr=e.blood_alloc(size,16)
    if(!ptr)throw RangeError('Insufficient WebAssembly memory')
    try{return fn(ptr)}finally{e.blood_free(ptr,size)}
  }

  function parse(text) {
    if(typeof text!=='string'||text.length<20||text.length>29)throw RangeError('Expected a timestamp with seconds and UTC offset')
    const src=new TextEncoder().encode(text)
    if(src.length!==text.length)throw RangeError('Expected ASCII')
    return withMemory(48,p=>{
      new Uint8Array(e.memory.buffer,p,src.length).set(src)
      if(e.ts_parse(p,src.length,p+32,2)!==1)throw RangeError('Invalid timestamp or missing offset')
      const [ms,offset]=new BigInt64Array(e.memory.buffer,p+32,2)
      return {epochMs:Number(ms),offsetMinutes:Number(offset)}
    })
  }
  function bucket(times,widthMs) {
    if(!(times instanceof BigInt64Array))throw TypeError('Expected BigInt64Array')
    if(!Number.isInteger(widthMs)||widthMs<1||widthMs>86400000)throw RangeError('Width must be 1 to 86400000 ms')
    const n=times.length
    return withMemory(Math.max(16,n*16),p=>{
      new BigInt64Array(e.memory.buffer,p,n).set(times)
      if(e.ts_bucket(p,n,BigInt(widthMs),p+8*n,n)!==1)throw RangeError('Timestamp outside supported range')
      return new BigInt64Array(e.memory.buffer,p+8*n,n).slice()
    })
  }

  function runs(times,width,mode) {
    if(!(times instanceof BigInt64Array))throw TypeError('Expected BigInt64Array')
    if(!Number.isSafeInteger(width)||width<0||(!mode&&(width===0||width>86400000)))
      throw RangeError('Invalid width in milliseconds')
    const n=times.length
    return withMemory(Math.max(16,24*n),p=>{
      new BigInt64Array(e.memory.buffer,p,n).set(times)
      const used=e.ts_runs(p,n,BigInt(width),mode,p+8*n,2*n)
      if(used<0)throw RangeError('Expected supported timestamps in ascending order')
      return new BigInt64Array(e.memory.buffer,p+8*n,used*2).slice()
    })
  }

  function parseMany(values){
    if(!Array.isArray(values)||values.length>1000000)throw RangeError('Expected up to one million timestamps')
    const n=values.length,bounds=new Uint32Array(n+1),parts=[]
    for(let i=0;i<n;i++){
      const value=values[i]
      const text=typeof value==='string'&&/^[\x00-\x7f]{20,29}$/.test(value)?value:''
      parts.push(text)
      bounds[i+1]=bounds[i]+text.length
    }
    const bytes=new TextEncoder().encode(parts.join(''))
    const offset=Math.ceil((bounds.byteLength+bytes.length)/8)*8
    return withMemory(offset+n*24,p=>{
      const start=p+bounds.byteLength
      new Uint32Array(e.memory.buffer,p,n+1).set(bounds)
      new Uint8Array(e.memory.buffer,start,bytes.length).set(bytes)
      if(e.ts_many(start,bytes.length,p,n+1,p+offset,3*n)!==n)throw Error('Invalid timestamp batch')
      const triples=new BigInt64Array(e.memory.buffer,p+offset,3*n)
      return Array.from({length:n},(_,i)=>triples[3*i]===1n?
        {epochMs:Number(triples[3*i+1]),offsetMinutes:Number(triples[3*i+2])}:null)
    })
  }
  function format(epochMs){
    if(!Number.isSafeInteger(epochMs))throw RangeError('Expected integer Unix milliseconds')
    return withMemory(32,p=>{
      if(e.ts_format(BigInt(epochMs),p,24)!==24)throw RangeError('UTC year must be 0001 through 9999')
      return new TextDecoder().decode(new Uint8Array(e.memory.buffer,p,24))
    })
  }
  function partitionDays(items,{maxParts=100000}={}){
    if(!Array.isArray(items)||!Number.isSafeInteger(maxParts)||maxParts<1||maxParts>1000000)
      throw RangeError('Invalid incident or partition budget')
    const parts=[]
    for(const {id,start,end} of items){
      if(typeof id!=='string'||!id||![start,end].every(Number.isSafeInteger)||start>=end||
         start< -62135596800000||end>253402300800000)throw RangeError('Invalid incident')
      for(let at=start;at<end;){
        if(parts.length>=maxParts)throw RangeError('Partition limit exceeded')
        const origin=Math.floor(at/86400000)*86400000
        const stop=Math.min(origin+86400000,end)
        parts.push({id,origin,start:at-origin,end:stop-origin})
        at=stop
      }
    }
    return parts.sort((a,b)=>a.origin-b.origin||a.start-b.start)
  }

  function calendar(times,period='month'){
    if(!(times instanceof BigInt64Array)||!['week','month','quarter','year'].includes(period))
      throw TypeError('Use sorted Unix milliseconds and a supported UTC period')
    const days=runs(times,86400000,0)
    const groups=[]
    for(let i=0;i<days.length;i+=2){
      const day=Number(days[i]),count=Number(days[i+1])
      const text=format(day),year=Number(text.slice(0,4)),month=Number(text.slice(5,7))
      let start,end
      if(period==='week'){
        const week=7*86400000
        start=Math.floor((day+3*86400000)/week)*week-3*86400000
        end=start+week
      }else{
        const stride=period==='month'?1:period==='quarter'?3:12
        const first=Math.floor((month-1)/stride)*stride+1
        function stamp(y,m){
          if(y===10000)return 253402300800000
          return parse(String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-01T00:00:00Z').epochMs
        }
        start=stamp(year,first)
        end=first+stride>12?stamp(year+1,1):stamp(year,first+stride)
      }
      if(groups.at(-1)?.start===start)groups.at(-1).count+=count
      else groups.push({start,end,count})
    }
    return groups
  }
  function resample(times,values,widthMs,{valid=new Uint8Array(),offsetMs=0}={}){
    if(!(times instanceof BigInt64Array)||!(values instanceof Int32Array)||!(valid instanceof Uint8Array))
      throw TypeError('Expected BigInt64Array, Int32Array and optional Uint8Array')
    const n=times.length
    if(n>1000000||values.length!==n||(valid.length&&valid.length!==n)||
       !Number.isSafeInteger(widthMs)||widthMs<1||widthMs>86400000||
       !Number.isSafeInteger(offsetMs)||offsetMs<0||offsetMs>=widthMs)
      throw RangeError('Invalid resample dimensions or interval')
    if(!n)return []
    const offset=Math.ceil((12*n+valid.length)/8)*8
    return withMemory(offset+64*n,p=>{
      new BigInt64Array(e.memory.buffer,p,n).set(times)
      new Int32Array(e.memory.buffer,p+8*n,n).set(values)
      new Uint8Array(e.memory.buffer,p+12*n,valid.length).set(valid)
      const size=e.ts_resample(p,n,p+8*n,n,p+12*n,valid.length,BigInt(widthMs),BigInt(offsetMs),p+offset,8*n)
      if(size<0)throw RangeError('Expected sorted timestamps in the supported range')
      const raw=new BigInt64Array(e.memory.buffer,p+offset,8*size)
      return Array.from({length:size},(_,i)=>{
        const j=8*i, count=Number(raw[j+2])
        const value=k=>count?Number(raw[j+k]):null
        return {start:Number(raw[j]),rows:Number(raw[j+1]),count,sum:raw[j+3],
          open:value(4),high:value(5),low:value(6),close:value(7)}
      })
    })
  }
  return {resample,calendar,parse,parseMany,format,partitionDays,bucket,histogram:(t,width)=>runs(t,width,0),sessions:(t,idle)=>runs(t,idle,1)}
}
