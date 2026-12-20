import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { toast } from "sonner"
import { useFormatter, useTranslations } from "use-intl/react"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { listUserSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { revokeUserSessionMutation } from "~/src/modules/session/use-cases/revoke-user-session"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useSessionDeviceName } from "~/src/hooks/use-session-device-name"

import { Button } from "~/src/presentation/components/shadcn/button"

import { SessionDeviceIcon } from "~/src/presentation/components/custom/settings/session-device-icon"

const route = getRouteApi("/admin/users/$userId")

export const UserSessionList = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.profile.sessions")
  const format = useFormatter()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const deviceName = useSessionDeviceName()

  const { userId } = route.useParams()
  const { data: sessions, dataUpdatedAt } = useSuspenseQuery(listUserSessionsQuery({ userId }))

  const revokeSession = useMutation({
    ...revokeUserSessionMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.USER })
      toast.success(t("feedback.revokeSuccess"))
    },
  })

  if (sessions.length === 0) {
    return <p className="px-(--card-spacing) text-sm text-muted-foreground">{t("empty")}</p>
  }

  return (
    <ul className="divide-y divide-border">
      {sessions.map((session) => (
        <li className="flex items-center justify-between gap-4 px-(--card-spacing) py-3" key={session.id}>
          <div className="flex min-w-0 items-center gap-3">
            <SessionDeviceIcon session={session} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{deviceName(session)}</p>
              <p className="text-spec text-muted-foreground">
                {t("activity", { signedIn: session.createdAt, time: format.relativeTime(session.updatedAt, dataUpdatedAt) })}
              </p>
            </div>
          </div>
          <Button
            className="h-8 shrink-0 px-3 text-spec text-destructive hover:bg-destructive/10 hover:text-destructive"
            isDisabled={revokeSession.isPending}
            onPress={() => {
              revokeSession.mutate({ sessionId: session.id })
            }}
            size="sm"
            variant="ghost"
          >
            {t("revoke")}
          </Button>
        </li>
      ))}
    </ul>
  )
}
