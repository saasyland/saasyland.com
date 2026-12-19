import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { FieldError } from "~/src/presentation/components/shadcn/field"

interface ValidationFieldErrorProps extends Omit<ComponentProps<typeof FieldError>, "children" | "errors"> {
  readonly message: string | undefined
  readonly namespace: string
  readonly params?: Record<string, Record<string, number | string>>
}

export const ValidationFieldError = ({ message = "", namespace, params, ...props }: ValidationFieldErrorProps): JSX.Element | undefined => {
  const t = useTranslations()
  const key = `${namespace}.${message}`

  if (message.length === 0) {
    return
  }

  return <FieldError {...props}>{t.has(key) ? t(key, params?.[message]) : t("errors.codes.VALIDATION")}</FieldError>
}
