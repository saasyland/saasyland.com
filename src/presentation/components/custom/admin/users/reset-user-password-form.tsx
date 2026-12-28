import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { setUserPasswordMutation } from "~/src/modules/user/use-cases/set-user-password"
import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { UserTextField } from "~/src/presentation/components/custom/admin/users/user-text-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

export const ResetUserPasswordForm = ({ user }: { readonly user: User["select"] }): JSX.Element => {
  const t = useTranslations("pages.admin.users.actions")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const setPassword = useMutation({
    ...setUserPasswordMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: USER.QUERY_KEYS.ALL })
      toast.success(t("feedback.resetPasswordSuccess"))
      dialog?.close()
    },
  })

  const form = useForm({
    defaultValues: { newPassword: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      setPassword.mutate({ ...value, userId: user.id })
    },

    validators: { onChange: accountZodSchemas.setPassword },
  })

  return (
    <DialogForm
      cancel={t("resetPasswordDialog.cancel")}
      confirm={t("resetPasswordDialog.confirm")}
      description={t("resetPasswordDialog.description", { name: user.name })}
      form={form}
      isPending={setPassword.isPending}
      title={t("resetPasswordDialog.title")}
    >
      <form.Field name="newPassword">
        {(field) => (
          <UserTextField
            autoComplete="new-password"
            field={field}

            label={t("resetPasswordDialog.password")}
            type="password"
          />
        )}
      </form.Field>
    </DialogForm>
  )
}
