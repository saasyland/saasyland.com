import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { revokeOtherSessionsMutation } from "~/src/modules/session/use-cases/revoke-other-sessions"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

export const RevokeOtherSessions = (): JSX.Element => {
  const t = useTranslations("auth.security.sessions")

  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const sessions = useSuspenseQuery(getActiveSessionsQuery).data
  const currentSessionId = useSuspenseQuery(getCurrentSessionQuery).data?.session.id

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

  if (sessions.every(({ id }) => id === currentSessionId)) {
    return <p className="px-(--card-spacing) py-4 text-sm text-muted-foreground">{t("noOthers")}</p>
  }

  return (
    <div className="flex justify-end px-(--card-spacing) py-4">
      <AlertDialogTrigger>
        <Button isPending={revokeOtherSessions.isPending} size="sm" variant="outline">
          {t("revokeOthers")}
        </Button>
        <ConfirmDialog
          cancel={t("revokeOthersDialog.cancel")}
          confirm={t("revokeOthersDialog.confirm")}
          description={t("revokeOthersDialog.description")}
          onPress={() => {
            revokeOtherSessions.mutate()
          }}
          title={t("revokeOthersDialog.title")}
        />
      </AlertDialogTrigger>
    </div>
  )
}
