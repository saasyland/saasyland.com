import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH_ERRORS } from "~/src/integrations/better-auth/auth.errors"
import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { showFieldError, submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { changePasswordMutation } from "~/src/modules/account/use-cases/change-password"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import type { useFormConfirmation } from "~/src/hooks/use-form-confirmation"
import { useRefreshAfterPasswordSaved } from "~/src/hooks/use-refresh-after-password-saved"

import { Button } from "~/src/presentation/components/shadcn/button"

import { PasswordField } from "~/src/presentation/components/custom/settings/password-field"
import { SETTINGS_CONTROL_CLASS } from "~/src/presentation/components/custom/settings/settings-styles"

export const ChangePasswordForm = ({ confirmation }: { readonly confirmation: ReturnType<typeof useFormConfirmation> }): JSX.Element => {
  const t = useTranslations("auth.security.password")
  const errorMessage = useErrorMessage()
  const refreshAfterPasswordSaved = useRefreshAfterPasswordSaved()

  const changePassword = useMutation({
    ...changePasswordMutation,

    onMutate: () => {
      confirmation.clear()
    },

    onSuccess: async () => {
      await refreshAfterPasswordSaved()
      confirmation.confirm(t("updated"))
    },
  })

  const form = useForm({
    defaultValues: { currentPassword: "", newPassword: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      changePassword.mutate(value, {
        onError: (error) => {
          if (error.message === AUTH_ERRORS.PASSWORD_COMPROMISED) {
            showFieldError({ fieldError: { controlId: "newPassword", field: "newPassword", message: error.message }, form: formApi })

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
      <form.Field name="currentPassword">
        {(field) => <PasswordField autoComplete="current-password" field={field} label={t("current")} />}
      </form.Field>
      <form.Field name="newPassword">{(field) => <PasswordField autoComplete="new-password" field={field} label={t("new")} />}</form.Field>
      <Button className="self-end" isPending={changePassword.isPending} size="sm" type="submit">
        {t("update")}
      </Button>
    </form>
  )
}
