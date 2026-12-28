import {readFile} from 'node:fs/promises'
import {createTimestride} from './web/timestride.mjs'
export {createTimestride}
export async function load(){
  return createTimestride(await readFile(new URL('./web/timestride.wasm',import.meta.url)))
}
