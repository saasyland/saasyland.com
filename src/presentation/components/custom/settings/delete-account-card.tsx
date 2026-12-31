import type { JSX } from "react"

import { useMutation, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { requestAccountDeletionMutation } from "~/src/modules/user/use-cases/request-account-deletion"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { AccountDeletionConsequences } from "~/src/presentation/components/custom/settings/account-deletion-consequences"
import { AccountSummaryRow } from "~/src/presentation/components/custom/settings/account-summary-row"
import { DeleteAccountForm } from "~/src/presentation/components/custom/settings/delete-account-form"

import { SETTINGS_ACTIONS_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/styles/classes/settings"

export const DeleteAccountCard = (): JSX.Element => {
  const t = useTranslations("auth.security.delete")
  const errorMessage = useErrorMessage()

  const user = useSuspenseQuery(getCurrentSessionQuery).data?.user

  const requestDeletion = useMutation({
    ...requestAccountDeletionMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },
  })

  if (user?.role === AUTH.ROLE.ADMIN) {
    return <AccountSummaryRow description={t("admin")} title={t("title")} />
  }

  return (
    <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
      <FieldContent className="gap-3">
        <div className="flex flex-col gap-0.5">
          <FieldTitle>
            <h3>{t("title")}</h3>
          </FieldTitle>
          <FieldDescription>{t("description")}</FieldDescription>
        </div>
        <AccountDeletionConsequences />
        {requestDeletion.isSuccess && (
          <output className="block rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-pretty text-foreground">
            {t("sent", { email: user?.email ?? "", hours: AUTH.EMAIL_LINK_LIFETIME_HOURS })}
          </output>
        )}
      </FieldContent>
      <div className={SETTINGS_ACTIONS_CLASS}>
        <DialogTrigger>
          <Button size="sm" variant="destructive">
            {t("start")}
          </Button>
          <Dialog className="sm:max-w-md">
            <DeleteAccountForm requestDeletion={requestDeletion} />
          </Dialog>
        </DialogTrigger>
      </div>
    </Field>
  )
}
