import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const page=await readFile(new URL('../web/index.html',import.meta.url),'utf8')
const initial=page.match(/<textarea[^>]*>([^<]*)<\/textarea>/)[1]
const fields={input:{value:initial},preview:{},status:{},run:{},reset:{},width:{value:'60000'}}
globalThis.document={getElementById:id=>fields[id]}
globalThis.fetch=async url=>new Response(await readFile(url))
await import('../web/demo.mjs')
assert.equal(fields.status.textContent,'3 events · 2 UTC buckets')
fields.input.value='bad'
fields.run.onclick()
assert.match(fields.status.textContent,/line 1/)
assert.equal(fields.preview.textContent,'')
fields.reset.onclick()
assert.equal(fields.input.value,initial)
assert.equal(fields.status.textContent,'3 events · 2 UTC buckets')
console.log('Demo initial output, error recovery and reset passed')
