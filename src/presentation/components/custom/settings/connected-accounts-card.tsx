import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useLocation, useRouter } from "@tanstack/react-router"
import { createClientOnlyFn } from "@tanstack/react-start"
import { CircleAlert } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { authClient } from "~/src/integrations/better-auth/auth.client"
import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKey, authErrorKeyFromSearch } from "~/src/integrations/better-auth/auth.errors"
import { settingsSearchSchema } from "~/src/integrations/better-auth/auth.zod"

import { ACCOUNT_QUERY_KEYS } from "~/src/modules/account/account.constants"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { unlinkAccountMutation } from "~/src/modules/account/use-cases/unlink-account"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { OAUTH_PROVIDERS, SETTINGS_TAB } from "~/src/data/auth"

import { Alert, AlertDescription } from "~/src/presentation/components/shadcn/alert"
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

import { Github } from "~/src/presentation/components/custom/icons/github"
import { Google } from "~/src/presentation/components/custom/icons/google"
import { SETTINGS_ACTIONS_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-section"

const ICONS = { [AUTH_PROVIDER.GITHUB]: Github, [AUTH_PROVIDER.GOOGLE]: Google } as const

type Provider = (typeof OAUTH_PROVIDERS)[number]["id"]

const linkSocial = createClientOnlyFn((data: Parameters<typeof authClient.linkSocial>[0]) => authClient.linkSocial(data))

export const ConnectedAccountsCard = (): JSX.Element => {
  const t = useTranslations()
  const router = useRouter()

  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const accounts = useSuspenseQuery(listAccountsQuery).data
  const linkError = useLocation({ select: (location) => settingsSearchSchema.parse(location.search).error })

  const connect = useMutation({
    mutationFn: (provider: Provider) => {
      const callbackURL = `${router.buildLocation({ to: "." }).publicHref}?${new URLSearchParams({ tab: SETTINGS_TAB.CONNECTED_ACCOUNTS }).toString()}`

      return linkSocial({
        callbackURL,
        errorCallbackURL: callbackURL,
        fetchOptions: {
          onError: (context) => {
            toast.error(t(`auth.errors.${authErrorKey(context.error)}`))
          },
        },
        provider,
      })
    },
  })

  const disconnect = useMutation({
    ...unlinkAccountMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: () => queryClient.invalidateQueries({ queryKey: ACCOUNT_QUERY_KEYS.ALL }),
  })

  const errorKey = authErrorKeyFromSearch(linkError)
  const isLastMethod = accounts.length === 1

  return (
    <>
      {errorKey !== undefined && (
        <div className="px-(--card-spacing) py-4">
          <Alert variant="destructive">
            <CircleAlert aria-hidden />
            <AlertDescription>{t(`auth.errors.${errorKey}`)}</AlertDescription>
          </Alert>
        </div>
      )}
      <ul className="divide-y divide-border">
        {OAUTH_PROVIDERS.map(({ id, name }) => {
          const Icon = ICONS[id]
          const account = accounts.find(({ providerId }) => providerId === id)

          return (
            <li key={id}>
              <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-foreground">
                    <Icon className="size-4" />
                  </div>
                  <FieldContent className="min-w-0">
                    <FieldTitle>{name}</FieldTitle>
                    <FieldDescription className="text-spec">
                      {!account && t("auth.security.accounts.notConnected")}
                      {account && t("auth.security.accounts.connected", { date: account.createdAt })}
                    </FieldDescription>
                  </FieldContent>
                </div>
                {!account && (
                  <div className={SETTINGS_ACTIONS_CLASS}>
                    <Button
                      aria-label={t("auth.security.accounts.connectLabel", { provider: name })}
                      isPending={connect.isPending && connect.variables === id}
                      onPress={() => {
                        connect.mutate(id)
                      }}
                      size="sm"
                      variant="outline"
                    >
                      {t("auth.security.accounts.connect")}
                    </Button>
                  </div>
                )}
                {account && !isLastMethod && (
                  <div className={SETTINGS_ACTIONS_CLASS}>
                    <AlertDialogTrigger>
                      <Button
                        aria-label={t("auth.security.accounts.disconnectLabel", { provider: name })}
                        isPending={disconnect.isPending && disconnect.variables.accountId === account.id}
                        size="sm"
                        variant="outline"
                      >
                        {t("auth.security.accounts.disconnect")}
                      </Button>
                      <AlertDialog>
                        <AlertDialogHeader>
                          <AlertDialogTitle>{t("auth.security.accounts.disconnectDialog.title", { provider: name })}</AlertDialogTitle>
                          <AlertDialogDescription>
                            {t("auth.security.accounts.disconnectDialog.description", { provider: name })}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>{t("auth.security.accounts.disconnectDialog.cancel")}</AlertDialogCancel>
                          <AlertDialogAction
                            onPress={() => {
                              disconnect.mutate(
                                { accountId: account.id },
                                {
                                  onSuccess: () => {
                                    toast.success(t("auth.security.accounts.disconnected", { provider: name }))
                                  },
                                },
                              )
                            }}
                            variant="destructive"
                          >
                            {t("auth.security.accounts.disconnectDialog.confirm")}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialog>
                    </AlertDialogTrigger>
                  </div>
                )}
              </Field>
            </li>
          )
        })}
      </ul>
      {isLastMethod && accounts.some(({ providerId }) => providerId !== AUTH_PROVIDER.CREDENTIAL) && (
        <p className="px-(--card-spacing) py-4 text-sm text-pretty text-muted-foreground">{t("auth.security.accounts.lastMethod")}</p>
      )}
    </>
  )
}
