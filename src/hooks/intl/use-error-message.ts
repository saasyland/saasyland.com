import { useTranslations } from "use-intl/react"

import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const VALIDATION_ERROR_NAMES = new Set(["ValidationError", "ZodError"])

export const useErrorMessage = (): ((error: Error) => string) => {
  const t = useTranslations()

  return ({ message, name }) => {
    if (VALIDATION_ERROR_NAMES.has(name)) {
      return t("errors.codes.VALIDATION_ERROR")
    }

    const candidates = [
      { key: message, namespace: "errors.codes" },
      { key: authErrorKey({ code: message }), namespace: NAMESPACES.AUTH.ERRORS },
    ]
    const translated = candidates.find(({ key, namespace }) => t.has(`${namespace}.${key}`))

    return translated ? t(`${translated.namespace}.${translated.key}`, { email: CONTACT_EMAIL }) : t("errors.codes.INTERNAL_ERROR")
  }
}
