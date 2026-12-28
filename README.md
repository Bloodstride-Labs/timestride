# Timestride

Compare logs recorded in different UTC offsets. Two clock readings can describe the same instant. Convert them to milliseconds before grouping events.

[Interactive demo](https://bloodstride-labs.vercel.app/timestride/) · [C header](timestride.h) · [Contributing](CONTRIBUTING.md) · [Open tasks](https://github.com/Bloodstride-Labs/timestride/issues)

## Quickstart

Use Node.js 22 or newer. The compiled WebAssembly module is included.

~~~sh
git clone https://github.com/Bloodstride-Labs/timestride.git
cd timestride
node tests/check.mjs
node tests/demo.mjs
~~~

Save this as example.mjs in the checkout and run node example.mjs.

~~~js
import {readFile} from 'node:fs/promises'
import {createTimestride} from './web/timestride.mjs'
const api = await createTimestride(await readFile('./web/timestride.wasm'))
const event = api.parse('1970-01-01T05:30:00+05:30')
console.log(event) // { epochMs: 0, offsetMinutes: 330 }
console.log([...api.bucket(BigInt64Array.of(-1n, 0n, 61000n), 60000)])
// [-60000n, 0n, 60000n]
~~~

## Input contract

Use YYYY-MM-DDTHH:mm:ss with an optional one to three decimal digits after a dot, followed by Z or a signed HH:mm offset. Years 0001–9999 use the Gregorian calendar. Lowercase separators, leap seconds, unknown -00:00 offsets and named time zones are rejected. Offset hours are 00–23 and minutes 00–59.

parse returns epochMs and signed offsetMinutes. bucket takes a BigInt64Array of milliseconds in [−62200000000000, 254000000000000] and a positive integer width up to 86400000 ms. It returns a fresh BigInt64Array of UTC-aligned start times. Times before 1970 round toward the earlier bucket.

The JavaScript adapter throws on invalid input and limits temporary memory to 128 MiB per call. The browser demo processes up to 500 lines locally.

## Native interface

ts_parse requires two int64 outputs, Unix milliseconds then signed offset minutes. Pass the byte count without a NUL terminator. ts_bucket requires one int64 output per timestamp. Both return 1 on success. Invalid inputs or short output buffers return −1. Use separate, non-overlapping input and output buffers. See [the C example](examples/basic.c) and [build instructions](CONTRIBUTING.md).

[MIT license](LICENSE)
