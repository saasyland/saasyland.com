import type { DefaultError, DefaultOptions } from "@tanstack/react-query"
import { type AnyRedirect, type NotFoundError, isNotFound, isRedirect } from "@tanstack/react-router"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { QUERY } from "~/src/integrations/tanstack-query/query.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

const ANSWERED_FAILURES = new Set<string>(
  [...Object.values(ERROR_CODES), ...Object.values(AUTH.ERRORS)].filter((code) => code !== ERROR_CODES.INTERNAL_ERROR),
)

type QueryFailure = AnyRedirect | DefaultError | NotFoundError

type RetryDecision = Exclude<NonNullable<DefaultOptions<QueryFailure>["queries"]>["retry"], boolean | number | undefined>

const isAnswer = (error: QueryFailure): boolean => isRedirect(error) || isNotFound(error) || ANSWERED_FAILURES.has(error.message)

export const retryTransientFailures: RetryDecision = (failureCount, error) => failureCount < QUERY.MAX_RETRIES && !isAnswer(error)
