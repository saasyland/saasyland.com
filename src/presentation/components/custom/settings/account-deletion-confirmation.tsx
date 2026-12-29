import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi, useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { removeUserData } from "~/src/integrations/better-auth/auth.session"

import { confirmAccountDeletionMutation } from "~/src/modules/user/use-cases/confirm-account-deletion"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { AccountDeletionConsequences } from "~/src/presentation/components/custom/settings/account-deletion-consequences"
import { AccountDeletionLinkMissing } from "~/src/presentation/components/custom/settings/account-deletion-link-missing"

import { ROUTES, ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.APP.SETTINGS.DELETE_ACCOUNT)

export const AccountDeletionConfirmation = (): JSX.Element => {
  const t = useTranslations("pages.app.delete-account")
  const router = useRouter()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { token } = route.useSearch()

  const confirmDeletion = useMutation({
    ...confirmAccountDeletionMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      removeUserData(queryClient)
      await router.navigate({ replace: true, to: ROUTES.HOME })
      router.clearCache()
      toast.success(t("deleted"))
    },
  })

  if (token) {
    return (
      <Card className="max-w-2xl">
        <CardHeader className="border-b">
          <CardTitle>
            <h2>{t("confirm.title")}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <AccountDeletionConsequences />
          <div className="flex flex-wrap justify-end gap-2">
            <LinkButton to={ROUTES.APP.SETTINGS.INDEX} size="sm" variant="outline">
              {t("confirm.keep")}
            </LinkButton>
            <Button
              isPending={confirmDeletion.isPending}
              onPress={() => {
                confirmDeletion.mutate({ token })
              }}
              size="sm"
              variant="destructive"
            >
              {t("confirm.delete")}
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return <AccountDeletionLinkMissing />
}
