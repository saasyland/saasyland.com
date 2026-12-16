import type { JSX } from "react"

import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { Laptop, Smartphone } from "lucide-react"
import { toast } from "sonner"
import { useFormatter, useTranslations } from "use-intl/react"

import type { AuthActiveSession } from "~/src/integrations/better-auth/auth.types"

import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { sessionDevice } from "~/src/modules/session/session.utils"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { revokeSessionMutation } from "~/src/modules/session/use-cases/revoke-session"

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
import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { SETTINGS_ACTIONS_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-section"

export const useSessionDeviceName = (): ((session: { readonly userAgent?: string | null | undefined }) => string) => {
  const t = useTranslations("auth.security.sessions")

  return (session) => {
    const { browser, os } = sessionDevice(session)
    if (browser !== undefined && os !== undefined) {
      return t("device", { browser, os })
    }

    return browser ?? os ?? t("unknownDevice")
  }
}

interface SessionRowProps {
  readonly isCurrent: boolean
  readonly session: AuthActiveSession
}

export const SessionRow = ({ isCurrent, session }: SessionRowProps): JSX.Element => {
  const t = useTranslations()
  const format = useFormatter()

  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { dataUpdatedAt } = useSuspenseQuery(getActiveSessionsQuery)
  const deviceName = useSessionDeviceName()

  const revokeSession = useMutation({
    ...revokeSessionMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.ALL })
      toast.success(t("auth.security.sessions.revoked"))
    },
  })

  const { isMobile } = sessionDevice(session)
  const device = deviceName(session)
  const location = session.country === null ? t("auth.security.sessions.unknownLocation") : t(`countries.${session.country}`)
  const lastActive = t("auth.security.sessions.activeAgo", { time: format.relativeTime(session.updatedAt, dataUpdatedAt) })
  const activity = isCurrent ? t("auth.security.sessions.activeNow") : lastActive
  const details = [location, session.ipAddress, activity].filter((detail) => detail !== null && detail !== "")

  return (
    <li>
      <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-muted-foreground">
            {isMobile && <Smartphone aria-hidden className="size-4" />}
            {!isMobile && <Laptop aria-hidden className="size-4" />}
          </div>
          <FieldContent className="min-w-0">
            <FieldTitle className="flex-wrap">
              <span>{device}</span>
              {isCurrent && <Badge variant="accent">{t("auth.security.sessions.thisDevice")}</Badge>}
            </FieldTitle>
            <FieldDescription className="text-spec text-pretty wrap-anywhere">
              {details.join(t("auth.security.sessions.separator"))}
            </FieldDescription>
            <FieldDescription className="text-spec">{t("auth.security.sessions.signedIn", { date: session.createdAt })}</FieldDescription>
          </FieldContent>
        </div>
        {!isCurrent && (
          <div className={SETTINGS_ACTIONS_CLASS}>
            <AlertDialogTrigger>
              <Button
                aria-label={t("auth.security.sessions.revokeLabel", { device })}
                isPending={revokeSession.isPending}
                size="sm"
                variant="outline"
              >
                {t("auth.security.sessions.revoke")}
              </Button>
              <AlertDialog>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("auth.security.sessions.revokeDialog.title", { device })}</AlertDialogTitle>
                  <AlertDialogDescription>{t("auth.security.sessions.revokeDialog.description", { device })}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("auth.security.sessions.revokeDialog.cancel")}</AlertDialogCancel>
                  <AlertDialogAction
                    onPress={() => {
                      revokeSession.mutate({ sessionId: session.id })
                    }}
                    variant="destructive"
                  >
                    {t("auth.security.sessions.revokeDialog.confirm")}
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
