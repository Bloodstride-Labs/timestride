# Timestride

Compare logs recorded in different UTC offsets. Two clock readings can describe the same instant. Convert them to milliseconds before grouping events.

[Interactive demo](https://bloodstride-labs.vercel.app/timestride/) · [C header](timestride.h) · [Contributing](CONTRIBUTING.md) · [Open tasks](https://github.com/Bloodstride-Labs/timestride/issues)

**Try it offline** · [Measure an incident across a clock change](examples/first-run.mjs) · [Find an open starter task](https://github.com/Bloodstride-Labs/timestride/issues?q=is%3Aissue+is%3Aopen+no%3Aassignee+-linked%3Apr+label%3A%22good+first+issue%22)

Two local readings show the same clock time. Their explicit UTC offsets put them an hour apart. From this checkout with Node.js 22+, run `node examples/first-run.mjs`. Expect `60 minutes elapsed`.

**[Open the workbench · Compare event traffic in UTC](https://bloodstride-labs.vercel.app/timestride/workbench/)**

Group event timestamps by minute, hour or day. Find the busiest bucket and export the counts alongside the normalized event times. Enter one timestamp per line with an explicit offset or Z. Invalid lines are listed separately. Limit 1 MiB and 50,000 events.

For a local preview, run `python -m http.server 8000 --bind 127.0.0.1 --directory web` from this checkout and open [the local workbench](http://127.0.0.1:8000/workbench/). Run `node tests/workbench.mjs` to exercise the sample and error cases.

## Normalize timestamped outages for interval reporting

Convert incident start and end times with different UTC offsets into a shared relative millisecond timeline. The JSON output feeds the Spanstride downtime command directly.

~~~sh
node tools/analyze.mjs examples/input.json
~~~

Run from the repository root with Node.js 22 or newer. The result goes to standard output. Redirect it to a new file to use it in another tool. The command accepts regular files up to 8 MiB. Use explicit offsets. originMs is the start of the reporting period. Relative endpoints must fit signed 32-bit milliseconds, about 24.85 days on either side. Outages crossing a boundary stay intact until Spanstride clips them.

Import the named function `run` from `./tools/analyze.mjs` for programmatic use. See [the workflow tests](tests/workflow.mjs) for input and output examples.

## Same instant, different calendar dates

An offset can move the calendar date without changing the instant. The
[offset-crossing example](examples/offset-crossing.mjs) parses
`2024-03-01T00:15:00+01:00` and `2024-02-29T23:15:00Z`, asserts that both
produce the same `epochMs` with different `offsetMinutes`, and prints both:

~~~sh
node examples/offset-crossing.mjs
~~~

Observed output:

~~~text
+01:00 -> 2024-02-29T23:15:00.000Z (1709248500000 ms, offset 60)
Z      -> 2024-02-29T23:15:00.000Z (1709248500000 ms, offset 0)
~~~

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

## Install a local release candidate

Use Node.js 22+ and npm. From this checkout run `npm pack --ignore-scripts`. In a separate project install the resulting file with `npm install --offline --ignore-scripts /path/to/package.tgz`, replacing the path with the printed tarball name. The package is marked private to prevent accidental publication. No registry release is implied.

~~~js
import {load} from '@bloodstride-labs/timestride'
const api = await load()
console.log(Object.keys(api))
~~~

The workflow subpath exports run for the file workflow. Use `python tests/package_check.py` for a clean offline installation and consumer check.

## Count arrivals and split sessions

```js
import {load} from './node.mjs'
const api = await load()
const times = BigInt64Array.of(-1n, 0n, 0n, 3n, 7n)
api.histogram(times, 10) // [-10n, 1n, 0n, 4n]
api.sessions(times, 3)   // [0n, 4n, 4n, 5n]
```

Use ordered Unix milliseconds. Histogram returns UTC bucket start and count pairs for populated buckets only, with widths of 1–86,400,000 ms. Sessions returns half-open input row ranges. Only gaps strictly greater than the nonnegative idle threshold split a session. Both return independent BigInt64Arrays.

Native callers use `ts_runs` with mode 0 or 1 respectively. Reserve two int64 slots per timestamp in a separate buffer. Invalid input or insufficient space returns -1 before writing. Success returns the number of pairs.

## Import incident logs

Run `node tools/incidents.mjs input.ndjson > valid.ndjson 2> rejected.ndjson` in the checkout. Each line must contain start and end ISO timestamps with seconds and an explicit offset. Output contains the one-based source line and Unix millisecond endpoints. Invalid UTF-8, malformed JSON, oversized lines and reversed durations produce separate diagnostics without the incident content. A nonzero exit indicates a fatal stream error.

Use `for await (const batch of incidents(chunks, {batchSize:256, maxLineBytes:65536}))` from node.mjs for a bounded mixed stream. Each endpoint passes through Blood. A final record without a newline is accepted.

## Parse a timestamp column in one call

Use `api.parseMany(['1970-01-01T00:00:00Z','bad'])` to get a timestamp record followed by null. Each result stays at its original row index. The incident reader sends both endpoints of each batch through this kernel together. Native ts_many takes a byte buffer and nondecreasing uint32 offsets from zero through the buffer length. Reserve three int64 values per row for status (1 or −1), epoch milliseconds and UTC offset minutes. Invalid offsets and short output buffers fail before any write. Maximum one million rows per call.

## Split long incidents into UTC days

Pass `api.partitionDays([{id:'deploy',start:-1,end:1}])` to obtain two one-millisecond intervals. Each record has the original ID, a UTC midnight origin in Unix milliseconds and half-open relative start and end ticks. Group by origin and pass the sorted pairs to Spanstride. A midnight endpoint never creates an empty day. The default limit is 100,000 fragments. Format an absolute time with `api.format(part.origin+part.start)`. Native ts_format writes 24 ASCII bytes including milliseconds and Z, without a terminating NUL, for UTC years 0001–9999.

## Use the native library from Python

From a checkout with Blood 0.0.25 and Python 3.10 or later, build the shared library once. This example uses Linux. On Windows build a DLL and supply its path instead.

```sh
cd native
blood build timestride --emit cdylib --opt 3 -o ../timestride.so
cd ..
python tests/binding.py ./timestride.so
```

```python
from python.timestride import Timestride
api = Timestride("./timestride.so")
print(api.histogram(api.parse_many(['1969-12-31T23:59:59.999Z', '1970-01-01T00:00:00Z']), 1000))
```

Scalar parse returns integer Unix milliseconds. A failed row in parse_many returns None in its original position. Filter or repair those rows before grouping. Histogram and sessions require sorted times. Sessions use half-open row indices. Load only a trusted local build matching the bundled C header.

## Count events by UTC calendar period

`api.calendar(times,'quarter')` accepts sorted BigInt64Array Unix milliseconds. Choose week, month, quarter or year. Groups contain inclusive start and exclusive end timestamps in milliseconds plus count. Weeks start Monday. The Blood histogram collapses rows into occupied UTC days before resolving calendar boundaries, so empty months do not consume output. UTC years 0001–9999 are supported. The end of the final period can fall outside the formatting range.

## TypeScript

The local package includes declarations for the Node, browser and workflow entry points. Use NodeNext or bundler resolution. The browser factory accepts a URL, bytes or a compiled WebAssembly module.

~~~ts
import { load } from '@bloodstride-labs/timestride'

const api = await load()
const stamp = api.parse('2026-01-01T00:00:00Z')
const minutes: BigInt64Array = api.bucket(BigInt64Array.of(BigInt(stamp.epochMs)), 60000)
~~~

Run the [consumer type checks](tests/types.mts) against an installed tarball with TypeScript 5.9.3. With the compiler installed locally, run the following in a POSIX shell.

~~~sh
TSC_JS="$PWD/node_modules/typescript/lib/tsc.js" python3 tests/package_check.py
~~~

Without TSC_JS the offline package check runs the JavaScript consumer alone.

## Resample readings into fixed intervals

~~~js
import {load} from './node.mjs'
const api = await load()
const ticks = BigInt64Array.of(-1n, 2n, 5n, 5n)
const values = Int32Array.of(0, 7, -2, 3)
const bars = api.resample(ticks, values, 10, {valid:Uint8Array.of(0,1,1,1)})
console.log(bars[1]) // start 0, rows 3, count 3, sum 8n, open 7, high 7, low -2, close 3
~~~

Use sorted Unix milliseconds and integer readings in fixed units. A 60,000 ms width with offsetMs 5,000 opens each minute at second five. Boundaries include the start and exclude the end, including before 1970. Equal timestamps keep input order. The width must be between one millisecond and one day. The offset must be nonnegative and smaller than the width.

Empty intervals are omitted. A bucket containing only missing readings has a row count, zero observations, a zero sum and null prices. JavaScript sums use bigint. Python accepts None and returns integer sums. For example, call api.resample([-1, 2, 5, 5], [None, 7, -2, 3], 10) on a Timestride instance. Both adapters accept at most one million readings per call.

Native ts_resample writes eight signed int64 slots per occupied interval in start, rows, count, sum, open, high, low and close order. Reserve eight slots per input row in a separate buffer. Check count before interpreting price slots. Invalid dimensions, intervals or times return −1 before writing.
