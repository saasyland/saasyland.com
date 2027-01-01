import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { showFieldError, submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { changePasswordMutation } from "~/src/modules/account/use-cases/change-password"

import { useRefreshAfterPasswordSaved } from "~/src/hooks/auth/use-refresh-after-password-saved"
import type { useFormConfirmation } from "~/src/hooks/forms/use-form-confirmation"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"

import { PasswordField } from "~/src/presentation/components/custom/settings/password-field"

import { SETTINGS_CONTROL_CLASS } from "~/src/presentation/styles/classes/settings"

export const ChangePasswordForm = ({ confirmation }: { readonly confirmation: ReturnType<typeof useFormConfirmation> }): JSX.Element => {
  const t = useTranslations("auth.security.password")
  const errorMessage = useErrorMessage()
  const refreshAfterPasswordSaved = useRefreshAfterPasswordSaved()

  const changePassword = useMutation({
    ...changePasswordMutation,

    onSuccess: async () => {
      await refreshAfterPasswordSaved()
      confirmation.confirm(t("updated"))
    },
  })

  const form = useForm({
    defaultValues: { currentPassword: "", newPassword: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      confirmation.clear()
      changePassword.mutate(value, {
        onError: (error) => {
          if (error.message === ERROR_CODES.PASSWORD_COMPROMISED.code) {
            showFieldError({
              fieldError: { controlId: "newPassword", field: "newPassword", message: AUTH.ERROR_MESSAGES.PASSWORD_COMPROMISED },
              form: formApi,
            })

            return
          }

          toast.error(errorMessage(error))
        },

        onSuccess: () => {
          formApi.reset()
        },
      })
    },

    validators: { onChange: accountZodSchemas.changePassword },
  })

  return (
    <form
      className={SETTINGS_CONTROL_CLASS}
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <form.Field name="currentPassword">{(field) => <PasswordField field={field} label={t("current")} />}</form.Field>
      <form.Field name="newPassword">{(field) => <PasswordField field={field} isNew label={t("new")} />}</form.Field>
      <Button className="self-end" isPending={changePassword.isPending} size="sm" type="submit">
        {t("update")}
      </Button>
    </form>
  )
}
