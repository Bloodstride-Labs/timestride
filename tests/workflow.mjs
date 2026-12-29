import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {run} from '../tools/analyze.mjs'
import {createTimestride} from '../web/timestride.mjs'
const raw=await readFile(new URL('../examples/input.json',import.meta.url))
const input=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw))

assert.deepEqual(run(input).intervals,[[0,120000],[420000,480000]])
assert.equal(run(input).window[1],600000)
assert.throws(()=>run({...input,intervals:[input.window.slice().reverse()]}))
assert.throws(()=>run({...input,window:[input.window[0],'2025-03-01T00:00:00Z']}))

// Europe/Berlin repeats 02:00-03:00 on 2024-10-27. Numeric offsets make both
// occurrences explicit: +02:00 is 00:00-01:00Z, +01:00 is 01:00-02:00Z.
const offsetChange={
  window:['2024-10-27T02:00:00+02:00','2024-10-27T03:00:00+01:00'],
  intervals:[
    ['2024-10-27T02:15:00+02:00','2024-10-27T02:45:00+01:00'],
    ['2024-10-27T02:15:00+01:00','2024-10-27T02:45:00+01:00'],
  ],
}
const result=run(offsetChange)
assert.deepEqual(result.window,[0,7200000])
assert.deepEqual(result.intervals,[[900000,6300000],[4500000,6300000]])
const first=result.intervals[0][1]-result.intervals[0][0]
const second=result.intervals[1][1]-result.intervals[1][0]
assert.deepEqual([first,second],[5400000,1800000])

const api=await createTimestride(await readFile(new URL('../web/timestride.wasm',import.meta.url)))
for(const [timestamp,epochMs] of [
  ['2024-10-27T02:15:00+02:00',1729988100000],
  ['2024-10-27T02:45:00+01:00',1729993500000],
  ['2024-10-27T02:15:00+01:00',1729991700000],
])assert.equal(api.parse(timestamp).epochMs,epochMs)
const firstRead=api.parse('2024-10-27T02:30:00+02:00')
const secondRead=api.parse('2024-10-27T01:30:00+01:00')
assert.equal(firstRead.epochMs,1729989000000)
assert.equal(firstRead.epochMs,secondRead.epochMs)
assert.deepEqual([firstRead.offsetMinutes,secondRead.offsetMinutes],[120,60])

console.log('timestride workflow checks passed')

import {incidents} from '../node.mjs'
{
  const item=JSON.stringify({start:'2026-01-01T00:00:00Z',end:'2026-01-01T01:00:00Z',label:'café'})
  const src=new TextEncoder().encode(item+'\r\n{\n'+'a'.repeat(120)+'\n'+item)
  const batches=[]
  for await(const batch of incidents(Array.from(src,v=>Uint8Array.of(v)),{batchSize:3,maxLineBytes:100}))
    batches.push(batch)
  assert.deepEqual(batches.map(b=>b.length),[3,1])
  assert.equal(batches[0][1].line,2)
  assert.equal(batches[0][2].error,'line too long')
  assert.equal(batches[1][0].line,4)
  assert.equal(batches[1][0].end-batches[1][0].start,3600000)
}

// Keep the README example executable from a fresh checkout.
await import('../examples/first-run.mjs')
