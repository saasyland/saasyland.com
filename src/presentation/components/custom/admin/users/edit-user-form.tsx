import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { renameUserMutation } from "~/src/modules/user/use-cases/rename-user"
import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { UserTextField } from "~/src/presentation/components/custom/admin/users/user-text-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

export const EditUserForm = ({ user }: { readonly user: User["select"] }): JSX.Element => {
  const t = useTranslations("pages.admin.users.actions")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const update = useMutation({
    ...renameUserMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: USER.QUERY_KEYS.ALL })
      toast.success(t("feedback.editSuccess"))
      dialog?.close()
    },
  })

  const defaultValues: User["renameUser"] = { name: user.name, userId: user.id }

  const form = useForm({
    defaultValues,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      update.mutate(value)
    },

    validators: { onChange: userZodSchemas.renameUser },
  })

  return (
    <DialogForm
      cancel={t("editDialog.cancel")}
      confirm={t("editDialog.confirm")}
      description={t("editDialog.description", { email: user.email })}
      form={form}
      isPending={update.isPending}
      title={t("editDialog.title")}
    >
      <form.Field name="name">{(field) => <UserTextField autoComplete="name" field={field} label={t("editDialog.name")} />}</form.Field>
    </DialogForm>
  )
}
