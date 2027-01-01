import type { DefaultError, DefaultOptions } from "@tanstack/react-query"
import { type AnyRedirect, type NotFoundError, isNotFound, isRedirect } from "@tanstack/react-router"

import { QUERY } from "~/src/integrations/tanstack-query/query.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

type QueryFailure = AnyRedirect | DefaultError | NotFoundError

type RetryDecision = Exclude<NonNullable<DefaultOptions<QueryFailure>["queries"]>["retry"], boolean | number | undefined>

const isRefusal = ({ message }: DefaultError): boolean => message !== ERROR_CODES.INTERNAL_ERROR.code && Object.hasOwn(ERROR_CODES, message)

const isAnswer = (error: QueryFailure): boolean => isRedirect(error) || isNotFound(error) || isRefusal(error)

export const retryTransientFailures: RetryDecision = (failureCount, error) => failureCount < QUERY.MAX_RETRIES && !isAnswer(error)
