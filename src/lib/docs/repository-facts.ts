import { HTTP } from "~/src/modules/_core/constants/http"

import { ROUTES } from "~/src/routes"

const OCTAL_RADIX = 8
const FILE_MODE_DIGITS = 4

export const cacheControlLine = (policy: string): string => `${HTTP.HEADER.CACHE_CONTROL}: ${policy}`

export const fileModeText = (mode: number): string => mode.toString(OCTAL_RADIX).padStart(FILE_MODE_DIGITS, "0")

export const polarWebhookUrl = (host: string): string => `https://${host}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`

export const renditionName = (height: number): string => `${height}p`

export const uncheckedStatements = ({
  checked,
  statements,
}: {
  readonly checked: readonly string[]
  readonly statements: Readonly<Record<string, readonly string[]>>
}): string[] => {
  const asked = new Set(checked)

  return Object.entries(statements).flatMap(([resource, actions]) =>
    actions.filter((action) => !asked.has(`${resource}.${action}`)).map((action) => `${resource}: ["${action}"]`),
  )
}
