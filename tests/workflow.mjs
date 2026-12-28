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
