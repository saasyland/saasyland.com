import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { revokeOtherSessionsMutation } from "~/src/modules/session/use-cases/revoke-other-sessions"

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

import { SessionRow } from "~/src/presentation/components/custom/settings/session-row"

export const SessionsCard = (): JSX.Element => {
  const t = useTranslations("auth.security.sessions")

  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const sessions = useSuspenseQuery(getActiveSessionsQuery).data
  const currentSessionId = useSuspenseQuery({ ...getCurrentSessionQuery, select: (current) => current?.session.id }).data

  const revokeOtherSessions = useMutation({
    ...revokeOtherSessionsMutation,
    onError: (error) => {
      toast.error(errorMessage(error))
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.ALL })
      toast.success(t("othersRevoked"))
    },
  })

  const current = sessions.filter(({ id }) => id === currentSessionId)
  const others = sessions.filter(({ id }) => id !== currentSessionId)

  return (
    <>
      <ul className="divide-y divide-border">
        {[...current, ...others].map((session) => (
          <SessionRow isCurrent={session.id === currentSessionId} key={session.id} session={session} />
        ))}
      </ul>
      {others.length === 0 && <p className="px-(--card-spacing) py-4 text-sm text-muted-foreground">{t("noOthers")}</p>}
      {others.length > 0 && (
        <div className="flex justify-end px-(--card-spacing) py-4">
          <AlertDialogTrigger>
            <Button isPending={revokeOtherSessions.isPending} size="sm" variant="outline">
              {t("revokeOthers")}
            </Button>
            <AlertDialog>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("revokeOthersDialog.title")}</AlertDialogTitle>
                <AlertDialogDescription>{t("revokeOthersDialog.description")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("revokeOthersDialog.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  onPress={() => {
                    revokeOtherSessions.mutate()
                  }}
                  variant="destructive"
                >
                  {t("revokeOthersDialog.confirm")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialog>
          </AlertDialogTrigger>
        </div>
      )}
    </>
  )
}
