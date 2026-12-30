import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import type { UseMutationResult } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { OverlayTriggerStateContext } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { accountZodSchemas } from "~/src/modules/account/account.zod"
import type { requestAccountDeletion } from "~/src/modules/user/use-cases/request-account-deletion"
import type { User } from "~/src/modules/user/user.types"

import { useHasPassword } from "~/src/hooks/auth/use-has-password"

import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"
import { PasswordField } from "~/src/presentation/components/custom/settings/password-field"

import { ROUTES } from "~/src/routes"

interface DeleteAccountFormProps {
  readonly requestDeletion: UseMutationResult<Awaited<ReturnType<typeof requestAccountDeletion>>, Error, User["requestAccountDeletion"]>
}

export const DeleteAccountForm = ({ requestDeletion }: DeleteAccountFormProps): JSX.Element => {
  const t = useTranslations("auth.security.delete")
  const router = useRouter()
  const dialog = use(OverlayTriggerStateContext)

  const hasPassword = useHasPassword()

  const form = useForm({
    defaultValues: { password: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      const callbackURL = router.buildLocation({ to: ROUTES.APP.SETTINGS.DELETE_ACCOUNT }).publicHref
      requestDeletion.mutate(hasPassword ? { ...value, callbackURL } : { callbackURL }, {
        onSuccess: () => {
          dialog?.close()
        },
      })
    },

    validators: hasPassword ? { onChange: accountZodSchemas.passwordInput } : {},
  })

  return (
    <DialogForm
      cancel={t("cancel")}
      confirm={t("send")}
      description={t("dialogDescription")}
      form={form}
      isPending={requestDeletion.isPending}
      title={t("dialogTitle")}
      variant="destructive"
    >
      {hasPassword && <form.Field name="password">{(field) => <PasswordField field={field} label={t("password")} />}</form.Field>}
    </DialogForm>
  )
}
