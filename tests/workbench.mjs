import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execute} from '../web/workbench/operation.mjs'
import {config} from '../web/workbench/config.mjs'
const sample=Object.fromEntries(config.fields.map(f=>[f.id,f.value]))
const check=(values={})=>execute({...sample,sample:true,...values},url=>readFile(url))
const result=await check()
assert.ok(result.report!==undefined||result.file)

assert.deepEqual(result.rows.map(x=>x.events),[3,1])
assert.equal((await check({width:'60000'})).rows.length,3)
assert.deepEqual((await check({events:sample.events+'\nbad'})).report.rejectedLines,[5])
await assert.rejects(check({events:'broken'}))

console.log('Timestride workbench checks passed')
