import type { LogEvent } from "~/src/modules/_core/constants/log-events"

interface LogEntry {
  readonly details?: Readonly<Record<string, number | string | undefined>>
  readonly error?: unknown
  readonly event: LogEvent
}

export const loggableError = (error: unknown): unknown =>
  error instanceof Error && "params" in error && "query" in error ? { cause: error.cause, query: error.query } : error

const write =
  (level: "debug" | "error" | "info" | "warn") =>
  ({ details, error, event }: LogEntry): void => {
    const entry = { event, ...details }
    const isFailure = Boolean(error)

    if (isFailure) {
      console[level](entry, loggableError(error))

      return
    }

    console[level](entry)
  }

export const logger = {
  debug: write("debug"),
  error: write("error"),
  info: write("info"),
  warn: write("warn"),
} as const
