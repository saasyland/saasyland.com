type LogValue = boolean | number | string

interface LoggedError {
  readonly message: string
  readonly name?: string
  readonly stack?: string | undefined
}

export type LogEntry = Readonly<Record<string, LoggedError | LogValue>> & { readonly message: string }

export const describeError = (error: unknown): LoggedError => {
  if (error instanceof Error) {
    return { message: error.message, name: error.name, stack: error.stack }
  }

  return { message: String(error) }
}

export const logError = (entry: LogEntry): void => {
  console.error(entry)
}

export const logWarning = (entry: LogEntry): void => {
  console.warn(entry)
}
