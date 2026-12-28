import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {run} from '../tools/analyze.mjs'
const raw=await readFile(new URL('../examples/input.json',import.meta.url))
const input=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw))

assert.deepEqual(run(input).intervals,[[0,120000],[420000,480000]])
assert.equal(run(input).window[1],600000)
assert.throws(()=>run({...input,intervals:[input.window.slice().reverse()]}))
assert.throws(()=>run({...input,window:[input.window[0],'2025-03-01T00:00:00Z']}))

console.log('timestride workflow checks passed')
