import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import type { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { unlinkAccountMutation } from "~/src/modules/account/use-cases/unlink-account"

import { useLinkSocialAccount } from "~/src/hooks/auth/use-link-social-account"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

import { SETTINGS_ACTIONS_CLASS } from "~/src/presentation/styles/classes/settings"

interface ConnectedAccountActionsProps {
  readonly provider: (typeof AUTH.OAUTH.PROVIDERS)[number]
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
      await queryClient.invalidateQueries({ queryKey: ACCOUNT.QUERY_KEYS.ALL })
      toast.success(t("disconnected", { provider: name }))
    },
  })

  if (account && accounts.length > 1) {
    return (
      <div className={SETTINGS_ACTIONS_CLASS}>
        <AlertDialogTrigger>
          <Button aria-label={t("disconnectLabel", { provider: name })} isPending={unlinkAccount.isPending} size="sm" variant="outline">
            {t("disconnect")}
          </Button>
          <ConfirmDialog
            cancel={t("disconnectDialog.cancel")}
            confirm={t("disconnectDialog.confirm")}
            description={t("disconnectDialog.description", { provider: name })}
            onPress={() => {
              unlinkAccount.mutate({ accountId: account.id })
            }}
            title={t("disconnectDialog.title", { provider: name })}
          />
        </AlertDialogTrigger>
      </div>
    )
  }

  if (account) {
    return
  }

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
