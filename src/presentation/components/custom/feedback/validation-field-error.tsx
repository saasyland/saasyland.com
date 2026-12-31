import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { FieldError } from "~/src/presentation/components/shadcn/field"

interface ValidationFieldErrorProps extends Omit<ComponentProps<typeof FieldError>, "children" | "errors"> {
  readonly message: string | undefined
  readonly namespace: string
  readonly values?: Readonly<Record<string, number | string>>
}

export const ValidationFieldError = ({ message, namespace, values, ...props }: ValidationFieldErrorProps): JSX.Element | undefined => {
  const t = useTranslations()

  if (message) {
    const key = `${namespace}.${message}`

    return <FieldError {...props}>{t.has(key) ? t(key, values) : t("errors.codes.VALIDATION_ERROR")}</FieldError>
  }
}
