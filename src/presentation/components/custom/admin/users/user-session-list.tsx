import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { SESSION } from "~/src/modules/session/session.constants"
import { listUserSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { revokeUserSessionMutation } from "~/src/modules/session/use-cases/revoke-user-session"

import { useSessionDeviceName } from "~/src/hooks/auth/use-session-device-name"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"
import { useFormat } from "~/src/hooks/intl/use-format"

import { Button } from "~/src/presentation/components/shadcn/button"

import { SessionDeviceIcon } from "~/src/presentation/components/custom/settings/session-device-icon"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.USERS.USER)

export const UserSessionList = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.profile.sessions")
  const format = useFormat()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const deviceName = useSessionDeviceName()

  const { userId } = route.useParams()
  const { data, dataUpdatedAt } = useSuspenseQuery(listUserSessionsQuery({ userId }))

  const revokeSession = useMutation({
    ...revokeUserSessionMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SESSION.QUERY_KEYS.USER })
      toast.success(t("feedback.revokeSuccess"))
    },
  })

  if (data.length === 0) {
    return <p className="px-(--card-spacing) text-sm text-muted-foreground">{t("empty")}</p>
  }

  return (
    <ul className="divide-y divide-border">
      {data.map((session) => (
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
