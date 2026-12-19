import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { listUserSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { revokeUserSessionsMutation } from "~/src/modules/session/use-cases/revoke-user-sessions"
import type { User } from "~/src/modules/user/user.types"

import { useErrorMessage } from "~/src/hooks/use-error-message"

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
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { UserSessionsList } from "~/src/presentation/components/custom/admin/users/user-sessions-list"

export const UserSessions = ({ user }: { readonly user: User["select"] }): JSX.Element => {
  const t = useTranslations("pages.admin.users.profile.sessions")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const sessions = useSuspenseQuery(listUserSessionsQuery({ userId: user.id })).data

  const revokeSessions = useMutation({
    ...revokeUserSessionsMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.USER })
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
            <AlertDialog>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("revokeAllDialog.title")}</AlertDialogTitle>
                <AlertDialogDescription>{t("revokeAllDialog.description", { name: user.name })}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("revokeAllDialog.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onPress={() => {
                    revokeSessions.mutate({ userId: user.id })
                  }}
                  variant="destructive"
                >
                  {t("revokeAllDialog.confirm")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialog>
          </AlertDialogTrigger>
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        <UserSessionsList userId={user.id} />
      </CardContent>
    </Card>
  )
}
