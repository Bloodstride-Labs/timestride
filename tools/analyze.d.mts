type Pair = readonly [string, string]
export function run(input: {window: Pair, intervals: readonly Pair[]}): {
  originMs: number
  window: [number, number]
  intervals: [number, number][]
}
