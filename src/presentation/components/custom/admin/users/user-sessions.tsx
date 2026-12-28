import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { SESSION } from "~/src/modules/session/session.constants"
import { listUserSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { revokeUserSessionsMutation } from "~/src/modules/session/use-cases/revoke-user-sessions"
import { getUserQuery } from "~/src/modules/user/use-cases/get-user"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { UserSessionList } from "~/src/presentation/components/custom/admin/users/user-session-list"
import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.USERS.USER)

export const UserSessions = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.profile.sessions")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { userId } = route.useParams()
  const user = useSuspenseQuery(getUserQuery({ userId })).data
  const sessions = useSuspenseQuery(listUserSessionsQuery({ userId })).data

  const revokeSessions = useMutation({
    ...revokeUserSessionsMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SESSION.QUERY_KEYS.USER })
      toast.success(t("feedback.revokeAllSuccess", { name: user.name }))
    },
  })

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description", { name: user.name })}</CardDescription>
        <CardAction>
          <AlertDialogTrigger>
            <Button isDisabled={sessions.length === 0 || revokeSessions.isPending} size="sm" variant="outline">
              {t("revokeAll")}
            </Button>
            <ConfirmDialog
              cancel={t("revokeAllDialog.cancel")}
              confirm={t("revokeAllDialog.confirm")}
              description={t("revokeAllDialog.description", { name: user.name })}
              onPress={() => {
                revokeSessions.mutate({ userId })
              }}
              title={t("revokeAllDialog.title")}
            />
          </AlertDialogTrigger>
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        <UserSessionList />
      </CardContent>
    </Card>
  )
}
