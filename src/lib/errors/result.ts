import { isNotFound, isRedirect } from "@tanstack/router-core"

import type { Result } from "~/src/modules/_core/types/result"

const FAILED = "failed"

const failureOf = (thrown: unknown): Extract<Result<never>, { readonly ok: false }> => ({
  error: thrown instanceof Error ? thrown : new Error(String(thrown), { cause: thrown }),
  ok: false,
  reason: FAILED,
})

export const attempt = <TValue>(run: () => TValue): Result<TValue> => {
  try {
    return { ok: true, value: run() }
  } catch (error) {
    return failureOf(error)
  }
}

export const attemptAsync = async <TValue>(run: () => Promise<TValue>): Promise<Result<TValue>> => {
  try {
    return { ok: true, value: await run() }
  } catch (error) {
    if (isRedirect(error) || isNotFound(error)) {
      throw error
    }

    return failureOf(error)
  }
}

export const attemptExpected = async <TValue, TReason extends string>({
  expected,
  run,
}: {
  readonly expected: readonly { readonly matches: (error: Error) => boolean; readonly reason: TReason }[]
  readonly run: () => Promise<TValue>
}): Promise<Result<TValue, TReason>> => {
  const result = await attemptAsync(run)
  if (result.ok) {
    return result
  }

  const expectation = expected.find(({ matches }) => matches(result.error))
  if (expectation) {
    return { ...result, reason: expectation.reason }
  }

  throw result.error
}
