import type { LogEvent } from "~/src/modules/_core/types/log-event"

export const loggableError = (error: Error | string) =>
  error instanceof Error && "params" in error && "query" in error ? { cause: error.cause, query: error.query } : error

const write =
  (level: "debug" | "error" | "info" | "warn") =>
  ({
    details,
    error,
    event,
  }: {
    readonly details?: Readonly<Record<string, number | string | undefined>>
    readonly error?: Error | string
    readonly event: LogEvent["name"]
  }): void => {
    const entry = { event, ...details }

    if (error instanceof Error || error) {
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
