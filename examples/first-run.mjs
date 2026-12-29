import assert from 'node:assert/strict'
import { load } from '../node.mjs'

const api = await load()
const opened = api.parse('2026-11-01T01:30:00-04:00')
const closed = api.parse('2026-11-01T01:30:00-05:00')
const minutes = (closed.epochMs - opened.epochMs) / 60000
assert.equal(minutes, 60)
assert.throws(() => api.parse('2026-11-01T01:30:00'))
console.log(minutes + ' minutes elapsed')
