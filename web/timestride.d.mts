/** Omit the source to fetch the sibling WASM file in the browser. */
export type KernelSource = string | URL | BufferSource | (WebAssembly.Module & object)

export interface Timestamp {
  epochMs: number
  offsetMinutes: number
}
export interface Incident {
  id: string
  start: number
  end: number
}
export interface DayPart extends Incident {
  /** UTC midnight in Unix milliseconds. Start and end are offsets from it. */
  origin: number
}
export interface CalendarBucket {
  start: number
  end: number
  count: number
}
export type Period = 'week' | 'month' | 'quarter' | 'year'

export interface TimeBar {
  start: number
  rows: number
  count: number
  sum: bigint
  open: number | null
  high: number | null
  low: number | null
  close: number | null
}

export interface Timestride {
  resample(times: BigInt64Array, values: Int32Array, widthMs: number,
           options?: {valid?: Uint8Array, offsetMs?: number}): TimeBar[]
  parse(text: string): Timestamp
  parseMany(values: readonly string[]): (Timestamp | null)[]
  format(epochMs: number): string
  /** Unix milliseconds, rounded down to the start of each bucket. */
  bucket(times: BigInt64Array, widthMs: number): BigInt64Array
  histogram(times: BigInt64Array, widthMs: number): BigInt64Array
  sessions(times: BigInt64Array, idleMs: number): BigInt64Array
  partitionDays(items: readonly Incident[], options?: {maxParts?: number}): DayPart[]
  calendar(times: BigInt64Array, period?: Period): CalendarBucket[]
}

export function createTimestride(source?: KernelSource): Promise<Timestride>
