import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import { ACCOUNT_QUERY_KEYS } from "~/src/modules/account/account.constants"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { unlinkAccountMutation } from "~/src/modules/account/use-cases/unlink-account"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useLinkSocialAccount } from "~/src/hooks/use-link-social-account"

import type { OAUTH_PROVIDERS } from "~/src/data/auth"
import { SETTINGS_ACTIONS_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/theme/settings"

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
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { Github, Google } from "~/src/presentation/components/custom/icons"

const ICONS = { [AUTH_PROVIDER.GITHUB]: Github, [AUTH_PROVIDER.GOOGLE]: Google } as const

interface ConnectedAccountRowProps {
  readonly provider: (typeof OAUTH_PROVIDERS)[number]
}

export const ConnectedAccountRow = ({ provider: { id, name } }: ConnectedAccountRowProps): JSX.Element => {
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

  const isLastMethod = accounts.length === 1
  const Icon = ICONS[id]

  return (
    <li>
      <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-foreground">
            <Icon className="size-4" />
          </div>
          <FieldContent className="min-w-0">
            <FieldTitle>{name}</FieldTitle>
            <FieldDescription className="text-spec">
              {!account && t("notConnected")}
              {account && t("connected", { date: account.createdAt })}
            </FieldDescription>
          </FieldContent>
        </div>
        {!account && (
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
        )}
        {account && !isLastMethod && (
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
        )}
      </Field>
    </li>
  )
}
