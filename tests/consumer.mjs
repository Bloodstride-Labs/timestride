import assert from 'node:assert/strict'
import {load} from '@bloodstride-labs/timestride'
const api=await load()
assert.equal(api.parse('1970-01-01T00:00:00Z').epochMs,0)
import {run} from '@bloodstride-labs/timestride/workflow'
assert.equal(typeof run,'function')
