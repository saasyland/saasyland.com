import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"

import { useHasPassword } from "~/src/hooks/auth/use-has-password"
import { useFormConfirmation } from "~/src/hooks/forms/use-form-confirmation"
import { useFormat } from "~/src/hooks/intl/use-format"

import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { FormConfirmation } from "~/src/presentation/components/custom/feedback/form-confirmation"
import { ChangePasswordForm } from "~/src/presentation/components/custom/settings/change-password-form"
import { SetPasswordForm } from "~/src/presentation/components/custom/settings/set-password-form"

import { SETTINGS_ROW_CLASS } from "~/src/presentation/styles/classes/settings"

export const PasswordCard = (): JSX.Element => {
  const t = useTranslations("auth.security.password")
  const format = useFormat()
  const confirmation = useFormConfirmation()

  const accounts = useSuspenseQuery(listAccountsQuery).data

  const hasPassword = useHasPassword()
  const providers = AUTH.OAUTH.PROVIDERS.filter(({ id }) => accounts.some(({ providerId }) => providerId === id)).map(({ name }) => name)

  const PasswordForm = hasPassword ? ChangePasswordForm : SetPasswordForm

  return (
    <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
      <FieldContent>
        <FieldTitle>
          <h3>{hasPassword ? t("title") : t("setTitle")}</h3>
        </FieldTitle>
        <FieldDescription>{hasPassword ? t("description") : t("setDescription", { providers: format.list(providers) })}</FieldDescription>
        <FormConfirmation ref={confirmation.ref}>{confirmation.message}</FormConfirmation>
      </FieldContent>
      <PasswordForm confirmation={confirmation} />
    </Field>
  )
}
