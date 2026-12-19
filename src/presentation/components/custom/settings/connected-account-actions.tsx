import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { ACCOUNT_QUERY_KEYS } from "~/src/modules/account/account.constants"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { unlinkAccountMutation } from "~/src/modules/account/use-cases/unlink-account"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useLinkSocialAccount } from "~/src/hooks/use-link-social-account"

import type { OAUTH_PROVIDERS } from "~/src/data/auth"
import { SETTINGS_ACTIONS_CLASS } from "~/src/presentation/theme/settings"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"

interface ConnectedAccountActionsProps {
  readonly provider: (typeof OAUTH_PROVIDERS)[number]
}

export const ConnectedAccountActions = ({ provider: { id, name } }: ConnectedAccountActionsProps): JSX.Element | undefined => {
  const t = useTranslations("auth.security.accounts")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const linkAccount = useLinkSocialAccount()

  const accounts = useSuspenseQuery(listAccountsQuery).data
  const account = accounts.find(({ providerId }) => providerId === id)

  const unlinkAccount = useMutation({
    ...unlinkAccountMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ACCOUNT_QUERY_KEYS.ALL })
      toast.success(t("disconnected", { provider: name }))
    },
  })

  if (!account) {
    return (
      <div className={SETTINGS_ACTIONS_CLASS}>
        <Button
          aria-label={t("connectLabel", { provider: name })}
          isPending={linkAccount.isPending}
          onPress={() => {
            linkAccount.mutate(id)
          }}
          size="sm"
          variant="outline"
        >
          {t("connect")}
        </Button>
      </div>
    )
  }

  if (accounts.length === 1) {
    return
  }

  return (
    <div className={SETTINGS_ACTIONS_CLASS}>
      <AlertDialogTrigger>
        <Button aria-label={t("disconnectLabel", { provider: name })} isPending={unlinkAccount.isPending} size="sm" variant="outline">
          {t("disconnect")}
        </Button>
        <AlertDialog>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("disconnectDialog.title", { provider: name })}</AlertDialogTitle>
            <AlertDialogDescription>{t("disconnectDialog.description", { provider: name })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("disconnectDialog.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onPress={() => {
                unlinkAccount.mutate({ accountId: account.id })
              }}
              variant="destructive"
            >
              {t("disconnectDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialog>
      </AlertDialogTrigger>
    </div>
  )
}
