import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { createUserMutation } from "~/src/modules/user/use-cases/create-user"
import { USER } from "~/src/modules/user/user.constants"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { UserTextField } from "~/src/presentation/components/custom/admin/users/user-text-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

import { ROUTES } from "~/src/routes"

const NEW_USER: User["createUser"] = { email: "", name: "", password: "", role: AUTH.DEFAULT_ROLE }

export const CreateUserForm = (): JSX.Element => {
  const t = useTranslations("pages.admin.users")
  const router = useRouter()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const create = useMutation({
    ...createUserMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async ({ user }) => {
      await queryClient.invalidateQueries({ queryKey: USER.QUERY_KEYS.ALL, refetchType: "none" })
      toast.success(t("actions.feedback.createSuccess", { name: user.name }))
      dialog?.close()
      await router.navigate({ params: { userId: user.id }, to: ROUTES.ADMIN.USERS.USER })
    },
  })

  const form = useForm({
    defaultValues: NEW_USER,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      create.mutate(value)
    },

    validators: { onChange: userZodSchemas.createUser },
  })

  return (
    <DialogForm
      cancel={t("actions.createDialog.cancel")}
      confirm={t("actions.createDialog.confirm")}
      description={t("actions.createDialog.description")}
      form={form}
      isPending={create.isPending}
      title={t("actions.createDialog.title")}
    >
      <form.Field name="name">
        {(field) => <UserTextField autoComplete="name" field={field} label={t("actions.createDialog.name")} />}
      </form.Field>
      <form.Field name="email">
        {(field) => <UserTextField autoComplete="email" field={field} label={t("actions.createDialog.email")} type="email" />}
      </form.Field>
      <form.Field name="password">
        {(field) => <UserTextField autoComplete="new-password" field={field} label={t("actions.createDialog.password")} type="password" />}
      </form.Field>
      <form.Field name="role">
        {(field) => (
          <OptionField
            field={field}
            label={t("actions.createDialog.role")}
            options={AUTH.ROLES.map((id) => ({ id, label: t(`filters.role.options.${id}`) }))}
          />
        )}
      </form.Field>
    </DialogForm>
  )
}
