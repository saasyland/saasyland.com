import type { LintCriterion, LintException } from "~/src/platform/lint/exceptions"

import { CACHE_CONTROL_HEADER } from "~/src/modules/_core/constants/api"

import { ROUTES } from "~/src/routes"

export type Fact = number | string | readonly string[]

export const cacheControlLine = (policy: string): string => `${CACHE_CONTROL_HEADER}: ${policy}`

interface LintExceptionCountOptions {
  readonly criteria: readonly LintCriterion[]
  readonly exceptions: readonly LintException[]
}

export const lintExceptionCount = ({ criteria, exceptions }: LintExceptionCountOptions): number => {
  const counted = new Set(criteria)

  return exceptions.filter(({ criterion }) => counted.has(criterion)).length
}

export const polarWebhookUrl = (host: string): string => `https://${host}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`

export const renditionName = (height: number): string => `${String(height)}p`

interface UncheckedStatementsOptions {
  readonly checked: readonly string[]
  readonly statements: Readonly<Record<string, readonly string[]>>
}

export const uncheckedStatements = ({ checked, statements }: UncheckedStatementsOptions): string[] => {
  const asked = new Set(checked)

  return Object.entries(statements).flatMap(([resource, actions]) =>
    actions.filter((action) => !asked.has(`${resource}.${action}`)).map((action) => `${resource}: ["${action}"]`),
  )
}
