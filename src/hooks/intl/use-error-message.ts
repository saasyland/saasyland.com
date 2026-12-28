import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const ERROR_NAMESPACES = new Map<string, { readonly namespace: string }>([
  ...Object.values(AUTH.ERRORS).map((key) => [key, { namespace: NAMESPACES.AUTH.ERRORS }] as const),
  ...Object.values(ERROR_CODES).map((code) => [code, { namespace: "errors.codes" }] as const),
])

const VALIDATION_ERROR_NAMES = new Set(["ValidationError", "ZodError"])

export const useErrorMessage = (): ((error: Error) => string) => {
  const t = useTranslations()

  return ({ message, name }) => {
    const known = ERROR_NAMESPACES.get(message)
    if (known) {
      return t(`${known.namespace}.${message}`, { email: CONTACT_EMAIL })
    }

    if (VALIDATION_ERROR_NAMES.has(name)) {
      return t("errors.codes.VALIDATION")
    }

    return t("errors.codes.INTERNAL_ERROR")
  }
}
