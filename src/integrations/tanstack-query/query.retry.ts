import type { QueryOptions } from "@tanstack/react-query"
import { isNotFound, isRedirect } from "@tanstack/react-router"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { QUERY } from "~/src/integrations/tanstack-query/query.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

const ANSWERED_FAILURES = new Set<string>(
  [...Object.values(ERROR_CODES), ...Object.values(AUTH.ERRORS)].filter((code) => code !== ERROR_CODES.INTERNAL_ERROR),
)

const isAnswer = (error: unknown): boolean =>
  isRedirect(error) || isNotFound(error) || (error instanceof Error && ANSWERED_FAILURES.has(error.message))

export const retryTransientFailures: Exclude<QueryOptions<unknown, unknown>["retry"], boolean | number | undefined> = (
  failureCount,
  error,
) => failureCount < QUERY.MAX_RETRIES && !isAnswer(error)
