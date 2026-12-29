export * from './web/timestride.mjs'
export function load(): Promise<import('./web/timestride.mjs').Timestride>

export type IncidentRow =
  | {line: number, start: number, end: number}
  | {line: number, error: 'line too long' | 'invalid UTF-8 or JSON' | 'invalid timestamp' | 'end must follow start'}

export function incidents(
  chunks: Iterable<Uint8Array> | AsyncIterable<Uint8Array>,
  options?: {batchSize?: number, maxLineBytes?: number}
): AsyncGenerator<IncidentRow[], void, unknown>
