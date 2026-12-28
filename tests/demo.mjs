import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const page=await readFile(new URL('../web/index.html',import.meta.url),'utf8')
const initial=page.match(/<textarea[^>]*>([^<]*)<\/textarea>/)[1]
const fields={input:{value:initial},preview:{},status:{},run:{},reset:{},width:{value:'60000'}}
globalThis.document={getElementById:id=>fields[id]}
globalThis.fetch=async url=>new Response(await readFile(url))
await import('../web/demo.mjs')
assert.equal(fields.status.textContent,'3 events · 2 UTC buckets')
assert.match(fields.preview.textContent,/\[\+05:30\]/)
assert.match(fields.preview.textContent,/\[Z\]/)
fields.input.value='1970-01-01T00:00:00+05:45\n1969-12-31T20:30:00-03:30\n1970-01-01T00:00:00Z'
fields.run.onclick()
const offsets=fields.preview.textContent.split('\n').map(line=>line.match(/\[([^\]]+)\]/)[1])
assert.deepEqual(offsets,['+05:45','-03:30','Z'])
fields.input.value='bad'
fields.run.onclick()
assert.match(fields.status.textContent,/line 1/)
assert.equal(fields.preview.textContent,'')
fields.reset.onclick()
assert.equal(fields.input.value,initial)
assert.equal(fields.status.textContent,'3 events · 2 UTC buckets')
assert.match(fields.preview.textContent,/\[\+05:30\]/)
console.log('Demo initial output, offset labels, error recovery and reset passed')
