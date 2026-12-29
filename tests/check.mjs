import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createTimestride} from '../web/timestride.mjs'
const api=await createTimestride(await readFile(new URL('../web/timestride.wasm',import.meta.url)))
for(const text of ['0001-01-01T00:00:00Z','9999-12-31T23:59:59.999Z','2024-02-29T00:00:00.1+05:30',
  '1969-12-31T23:59:59.99-04:00','2000-02-29T20:00:00Z','1970-01-01T00:00:00+00:00'])
  assert.equal(api.parse(text).epochMs,Date.parse(text))
assert.deepEqual(api.parse('1970-01-01T05:30:00+05:30'),{epochMs:0,offsetMinutes:330})
for(const bad of ['','1900-02-29T00:00:00Z','1970-01-01T00:00:00-00:00','2020-06-31T18:00:00Z',
  '2024-01-01T24:00:00Z','2020-01-01T00:00:60Z','2020-01-01T00:00:00.1234Z','2024-02-29T00:00:00+24:00',
  '0000-01-01T00:00:00Z','2020-01-01T00:00:00.1','2020-01-01T00:00:00.Z'])
  assert.throws(()=>api.parse(bad))
const complete='2024-02-29T12:34:56.123+05:45'
for(let end=0;end<complete.length;end++)assert.throws(()=>api.parse(complete.slice(0,end)))
assert.deepEqual(api.parse(complete),{epochMs:Date.parse(complete),offsetMinutes:345})
assert.equal(api.parse('2024-03-01T00:00:00Z').epochMs,Date.parse('2024-03-01T00:00:00Z'))
const times=BigInt64Array.from({length:2000},(_,i)=>BigInt((i-1000)*43200000001))
for(const t of times)assert.equal(api.parse(new Date(Number(t)).toISOString()).epochMs,Number(t))
for(const w of [1,997,60000,86400000]){
  const a=times.subarray(1)
  const result=api.bucket(a,w)
  assert.deepEqual([...result],Array.from(a,x=>BigInt(Math.floor(Number(x)/w)*w)))
}
assert.deepEqual([...api.bucket(BigInt64Array.of(-1n,0n,1n),10)],[-10n,0n,0n])
assert.throws(()=>api.bucket(times,0))
assert.throws(()=>api.bucket(BigInt64Array.of(2n**62n),10))
console.log('2,000 timestamp round trips, offset, rejection and bucket tests passed')

{
  const t=BigInt64Array.of(-1n,0n,0n,3n,7n,31536000007n)
  assert.deepEqual([...api.histogram(t,10)],[-10n,1n,0n,4n,31536000000n,1n])
  assert.deepEqual([...api.sessions(t,3)],[0n,4n,4n,5n,5n,6n])
  assert.deepEqual([...api.sessions(t,0)],[0n,1n,1n,3n,3n,4n,4n,5n,5n,6n])
  for(const op of [api.histogram,api.sessions]){
    assert.equal(op(new BigInt64Array(),10).length,0)
    assert.throws(()=>op(t.slice().reverse(),1))
    assert.throws(()=>op(t,-1))
  }
  assert.throws(()=>api.histogram(t,0))
}

{
  const values=Array.from({length:10000},(_,i)=>i%37?new Date(i*937125-100000).toISOString():'bad')
  assert.deepEqual(api.parseMany(values),values.map(v=>v==='bad'?null:api.parse(v)))
  assert.deepEqual(api.parseMany([]),[])
  assert.deepEqual(api.parseMany(['😎',null,'1970-01-01T01:00:00+01:00']),[null,null,{epochMs:0,offsetMinutes:60}])
}

{
  for(const t of [-62135596800000,-1,0,951782400000,253402300799999])
    assert.equal(api.format(t),new Date(t).toISOString())
  assert.throws(()=>api.format(253402300800000))
  const start=Date.parse('2024-01-31T23:59:59.123Z'),end=Date.parse('2024-03-01T00:00:00Z')
  const rows=[{id:'x',start,end}],parts=api.partitionDays(rows)
  assert.equal(parts.length,30)
  assert.equal(parts.reduce((sum,x)=>sum+x.end-x.start,0),end-start)
  assert.ok(parts.every(x=>x.id==='x'&&x.start>=0&&x.end<=86400000))
  assert.throws(()=>api.partitionDays(rows,{maxParts:29}))
}

{
  const dates=['1969-12-31','1970-01-01','2024-02-29','2024-03-31','2024-04-01']
  const raw=BigInt64Array.from(dates,d=>BigInt(Date.parse(d)))
  assert.deepEqual(api.calendar(raw,'quarter').map(r=>r.count),[1,1,2,1])
  assert.equal(api.calendar(raw,'week')[0].start,Date.parse('1969-12-29'))
  assert.equal(api.calendar(raw,'month')[2].end,Date.parse('2024-03-01'))
  assert.equal(api.calendar(BigInt64Array.of(253402300799999n),'year')[0].end,253402300800000)
  assert.throws(()=>api.calendar(raw.reverse(),'month'))
}

{
  for(let trial=1;trial<=120;trial++){
    const times=BigInt64Array.from({length:trial},(_,i)=>BigInt(Math.floor(i/3)*17-154))
    const values=Int32Array.from(times,(_,i)=>i%7-4)
    const valid=Uint8Array.from(values,(_,i)=>Number(i%5!==1))
    const ref=new Map(),width=trial,offsetMs=trial-1
    for(const [i,tick] of times.entries()){
      const start=Math.floor((Number(tick)-offsetMs)/width)*width+offsetMs
      if(!ref.has(start))ref.set(start,{start,rows:0,count:0,sum:0n,open:null,high:null,low:null,close:null})
      const r=ref.get(start)
      r.rows++
      if(valid[i]){
        const v=values[i]
        r.count++;r.sum+=BigInt(v)
        r.open??=v;r.close=v
        r.high=Math.max(r.high??v,v);r.low=Math.min(r.low??v,v)
      }
    }
    assert.deepEqual(api.resample(times,values,width,{valid,offsetMs}),[...ref.values()])
  }
  assert.throws(()=>api.resample(BigInt64Array.of(1n,0n),Int32Array.of(1,2),1))
  assert.throws(()=>api.resample(BigInt64Array.of(1n),Int32Array.of(2),1,{offsetMs:1}))
  console.log('120 differential resampling cases passed')
}
