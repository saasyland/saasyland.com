import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import type { AuthActiveSession } from "~/src/integrations/better-auth/auth.types"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { revokeSessionMutation } from "~/src/modules/session/use-cases/revoke-session"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useSessionDeviceName } from "~/src/hooks/use-session-device-name"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"

import { ConfirmDialog } from "~/src/presentation/components/custom/confirm-dialog"
import { SETTINGS_ACTIONS_CLASS } from "~/src/presentation/components/custom/settings/settings-styles"

interface RevokeSessionProps {
  readonly session: AuthActiveSession
}

export const RevokeSession = ({ session }: RevokeSessionProps): JSX.Element => {
  const t = useTranslations("auth.security.sessions")

  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const deviceName = useSessionDeviceName()
  const device = deviceName(session)

  const revokeSession = useMutation({
    ...revokeSessionMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.ALL })
      toast.success(t("revoked"))
    },
  })

  return (
    <div className={SETTINGS_ACTIONS_CLASS}>
      <AlertDialogTrigger>
        <Button aria-label={t("revokeLabel", { device })} isPending={revokeSession.isPending} size="sm" variant="outline">
          {t("revoke")}
        </Button>
        <ConfirmDialog
          cancel={t("revokeDialog.cancel")}
          confirm={t("revokeDialog.confirm")}
          description={t("revokeDialog.description", { device })}
          onPress={() => {
            revokeSession.mutate({ sessionId: session.id })
          }}
          title={t("revokeDialog.title", { device })}
        />
      </AlertDialogTrigger>
    </div>
  )
}
