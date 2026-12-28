import {readFile} from 'node:fs/promises'
import {createTimestride} from '../web/timestride.mjs'

const api=await createTimestride(await readFile(new URL('../web/timestride.wasm',import.meta.url)))
const plusOne=api.parse('2024-03-01T00:15:00+01:00')
const utc=api.parse('2024-02-29T23:15:00Z')
if(plusOne.epochMs!==utc.epochMs)throw Error('The two readings must be the same instant.')
if(plusOne.offsetMinutes===utc.offsetMinutes)throw Error('The source offsets must differ.')
console.log('+01:00 -> '+new Date(plusOne.epochMs).toISOString()+' ('+plusOne.epochMs+' ms, offset '+plusOne.offsetMinutes+')')
console.log('Z      -> '+new Date(utc.epochMs).toISOString()+' ('+utc.epochMs+' ms, offset '+utc.offsetMinutes+')')
