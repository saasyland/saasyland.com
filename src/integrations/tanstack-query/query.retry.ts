import type { QueryOptions } from "@tanstack/react-query"
import { isNotFound, isRedirect } from "@tanstack/react-router"

import { AUTH_ERRORS } from "~/src/integrations/better-auth/auth.errors"
import { QUERY_MAX_RETRIES } from "~/src/integrations/tanstack-query/query.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"

const ANSWERED_FAILURES = new Set<string>(
  [...Object.values(ERROR_CODES), ...Object.values(AUTH_ERRORS)].filter((code) => code !== ERROR_CODES.INTERNAL_ERROR),
)

const isAnswer = (error: unknown): boolean =>
  isRedirect(error) || isNotFound(error) || (error instanceof Error && ANSWERED_FAILURES.has(error.message))

type ShouldRetry = Exclude<QueryOptions<unknown, unknown>["retry"], boolean | number | undefined>

export const retryTransientFailures: ShouldRetry = (failureCount, error) => failureCount < QUERY_MAX_RETRIES && !isAnswer(error)
