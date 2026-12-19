import { type JSX, useId } from "react"

import { useForm } from "@tanstack/react-form"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import type { User } from "~/src/modules/user/user.types"
import { userZodSchemas } from "~/src/modules/user/user.zod"

import { Button } from "~/src/presentation/components/shadcn/button"
import { DialogClose, DialogFooter } from "~/src/presentation/components/shadcn/dialog"

import { PasswordField } from "~/src/presentation/components/custom/settings/password-field"

import { ROUTES } from "~/src/routes"

const passwordSchema = userZodSchemas.requestAccountDeletion.pick({ password: true }).required()

interface DeleteAccountFormProps {
  readonly isPending: boolean
  readonly onRequest: (request: User["requestAccountDeletion"]) => void
}

export const DeleteAccountForm = ({ isPending, onRequest }: DeleteAccountFormProps): JSX.Element => {
  const t = useTranslations("auth.security.delete")
  const passwordId = useId()
  const router = useRouter()

  const hasPassword = useSuspenseQuery(listAccountsQuery).data.some(({ providerId }) => providerId === AUTH_PROVIDER.CREDENTIAL)

  const form = useForm({
    defaultValues: { password: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      const callbackURL = router.buildLocation({ to: ROUTES.APP.SETTINGS.DELETE_ACCOUNT }).publicHref
      onRequest(hasPassword ? { callbackURL, password: value.password } : { callbackURL })
    },

    validators: hasPassword ? { onChange: passwordSchema } : {},
  })

  return (
    <form
      className="flex flex-col gap-4"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      {hasPassword && (
        <form.Field name="password">
          {(field) => <PasswordField autoComplete="current-password" field={field} id={passwordId} label={t("password")} />}
        </form.Field>
      )}
      <DialogFooter>
        <DialogClose>{t("cancel")}</DialogClose>
        <Button isPending={isPending} type="submit" variant="destructive">
          {t("send")}
        </Button>
      </DialogFooter>
    </form>
  )
}
