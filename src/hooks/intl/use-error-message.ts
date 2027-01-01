import { useTranslations } from "use-intl/react"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const VALIDATION_ERROR_NAMES = new Set(["ValidationError", "ZodError"])

export const useErrorMessage = (): ((error: Error) => string) => {
  const t = useTranslations()

  return ({ message, name }) => {
    if (VALIDATION_ERROR_NAMES.has(name)) {
      return t("errors.codes.VALIDATION_ERROR")
    }

    if (t.has(`errors.codes.${message}`)) {
      return t(`errors.codes.${message}`, { email: CONTACT_EMAIL })
    }

    if (t.has(`auth.errors.${message}`)) {
      return t(`auth.errors.${message}`, { email: CONTACT_EMAIL })
    }

    return t("errors.codes.INTERNAL_ERROR")
  }
}
