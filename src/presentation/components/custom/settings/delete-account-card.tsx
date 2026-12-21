import { type JSX, useState } from "react"

import { useMutation, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { requestAccountDeletionMutation } from "~/src/modules/user/use-cases/request-account-deletion"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { AccountDeletionConsequences } from "~/src/presentation/components/custom/settings/account-deletion-consequences"
import { DeleteAccountForm } from "~/src/presentation/components/custom/settings/delete-account-form"
import { SETTINGS_ACTIONS_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-styles"

export const DeleteAccountCard = (): JSX.Element => {
  const t = useTranslations("auth.security.delete")
  const errorMessage = useErrorMessage()

  const [isOpen, setIsOpen] = useState(false)

  const email = useSuspenseQuery(getCurrentSessionQuery).data?.user.email ?? ""

  const requestDeletion = useMutation({
    ...requestAccountDeletionMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: () => {
      setIsOpen(false)
    },
  })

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
            {t("sent", { email, hours: EMAIL_LINK_LIFETIME_HOURS })}
          </output>
        )}
      </FieldContent>
      <div className={SETTINGS_ACTIONS_CLASS}>
        <Button
          onPress={() => {
            setIsOpen(true)
          }}
          size="sm"
          variant="destructive"
        >
          {t("start")}
        </Button>
      </div>
      <Dialog className="sm:max-w-md" isOpen={isOpen} onOpenChange={setIsOpen}>
        <DialogHeader>
          <DialogTitle>{t("dialogTitle")}</DialogTitle>
          <DialogDescription>{t("dialogDescription")}</DialogDescription>
        </DialogHeader>
        <DeleteAccountForm
          isPending={requestDeletion.isPending}
          onRequest={(request) => {
            requestDeletion.mutate(request)
          }}
        />
      </Dialog>
    </Field>
  )
}
