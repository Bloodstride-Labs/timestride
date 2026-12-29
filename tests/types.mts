import { load, createTimestride } from '@bloodstride-labs/timestride'
import { createTimestride as browser, type Timestride } from '@bloodstride-labs/timestride/browser'
import { run } from '@bloodstride-labs/timestride/workflow'

const api: Timestride = await load()
const bytes = new Uint8Array(8)
const compiled = new WebAssembly.Module(bytes)
const initialized: Promise<Timestride>[] = [
  browser(), browser('/kernel.wasm'), browser(bytes), browser(bytes.buffer),
  createTimestride(new URL('https://example.org/kernel.wasm')), browser(compiled)
]

import { incidents } from '@bloodstride-labs/timestride'
const epoch: number = api.parse('2026-01-01T00:00:00Z').epochMs
const offsets = api.parseMany(['invalid', '2026-01-01T00:00:00Z'])
const offset: number | undefined = offsets[0]?.offsetMinutes
const ticks = BigInt64Array.of(0n, 4000n)
const starts: BigInt64Array = api.bucket(ticks, 1000)
const count: number = api.calendar(ticks, 'quarter')[0].count
for await (const batch of incidents([bytes])) {
  for (const row of batch) {
    const detail: string | number = 'error' in row ? row.error : row.start
  }
}
const origin: number = run({window: ['a','b'], intervals: []}).originMs
// @ts-expect-error timestamps must be a packed signed 64-bit array
api.bucket([0, 1], 1000)
// @ts-expect-error the width uses number milliseconds
api.bucket(ticks, 1000n)
// @ts-expect-error a malformed string yields a null slot
offsets[0].epochMs
// @ts-expect-error unsupported UTC grouping
api.calendar(ticks, 'day')

const exact: bigint = api.resample(ticks, Int32Array.of(1,2), 1000)[0].sum
