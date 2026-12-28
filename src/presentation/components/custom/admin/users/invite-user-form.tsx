import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useLocale, useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { getLocaleName } from "~/src/modules/_core/utils/locale"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import { invitationZodSchemas } from "~/src/modules/invitation/invitation.zod"
import { createInvitationMutation } from "~/src/modules/invitation/use-cases/create-invitation"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { UserTextField } from "~/src/presentation/components/custom/admin/users/user-text-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

const { shape } = invitationZodSchemas.createInvitation

export const InviteUserForm = (): JSX.Element => {
  const t = useTranslations("pages.admin.users")
  const locale = useLocale()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const invite = useMutation({
    ...createInvitationMutation,

    onError: (error) => {
      toast.error(error.message === ERROR_CODES.CONFLICT ? t("invitations.feedback.conflict") : errorMessage(error))
    },

    onSuccess: async ({ email }) => {
      await queryClient.invalidateQueries({ queryKey: INVITATION.QUERY_KEYS.ALL })
      toast.success(t("invitations.feedback.sent", { email }))
      dialog?.close()
    },
  })

  const defaultValues: Invitation["createInvitation"] = { email: "", locale: shape.locale.parse(locale), role: AUTH.DEFAULT_ROLE }

  const form = useForm({
    defaultValues,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      invite.mutate(value)
    },

    validators: { onChange: invitationZodSchemas.createInvitation },
  })

  return (
    <DialogForm
      cancel={t("invitations.dialog.cancel")}
      confirm={t("invitations.dialog.confirm")}
      description={t("invitations.dialog.description", { days: INVITATION.LIFETIME_DAYS })}
      form={form}
      isPending={invite.isPending}
      title={t("invitations.dialog.title")}
    >
      <form.Field name="email">
        {(field) => <UserTextField autoComplete="email" field={field} label={t("invitations.dialog.email")} type="email" />}
      </form.Field>
      <form.Field name="role">
        {(field) => (
          <OptionField
            field={field}
            label={t("invitations.dialog.role")}
            options={AUTH.ROLES.map((id) => ({ id, label: t(`filters.role.options.${id}`) }))}
          />
        )}
      </form.Field>
      <form.Field name="locale">
        {(field) => (
          <OptionField
            field={field}
            label={t("invitations.dialog.language")}
            options={I18N.SUPPORTED_LOCALES.map((id) => ({ id, label: getLocaleName(id), lang: id }))}
          />
        )}
      </form.Field>
    </DialogForm>
  )
}
