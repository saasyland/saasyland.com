import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "use-intl/react"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"

import { useFormConfirmation } from "~/src/hooks/use-form-confirmation"
import { useHasPassword } from "~/src/hooks/use-has-password"

import { OAUTH_PROVIDERS } from "~/src/data/auth"

import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { FormConfirmation } from "~/src/presentation/components/custom/form-confirmation"
import { ChangePasswordForm } from "~/src/presentation/components/custom/settings/change-password-form"
import { SetPasswordForm } from "~/src/presentation/components/custom/settings/set-password-form"
import { SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-styles"

export const PasswordCard = (): JSX.Element => {
  const t = useTranslations("auth.security.password")
  const format = useFormatter()
  const confirmation = useFormConfirmation()

  const accounts = useSuspenseQuery(listAccountsQuery).data

  const hasPassword = useHasPassword()
  const providers = OAUTH_PROVIDERS.filter(({ id }) => accounts.some(({ providerId }) => providerId === id)).map(({ name }) => name)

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
