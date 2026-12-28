import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"

import { useSessionDeviceName } from "~/src/hooks/auth/use-session-device-name"
import { useFormat } from "~/src/hooks/intl/use-format"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { RevokeSession } from "~/src/presentation/components/custom/settings/revoke-session"
import { SessionDeviceIcon } from "~/src/presentation/components/custom/settings/session-device-icon"

import { SETTINGS_ROW_CLASS } from "~/src/presentation/styles/classes/settings"

interface SessionRowProps {
  readonly isCurrent: boolean
  readonly session: Auth["activeSession"]
}

export const SessionRow = ({ isCurrent, session }: SessionRowProps): JSX.Element => {
  const t = useTranslations()
  const format = useFormat()

  const { dataUpdatedAt } = useSuspenseQuery(getActiveSessionsQuery)
  const deviceName = useSessionDeviceName()

  const location = session.country ? t(`countries.${session.country}`) : t("auth.security.sessions.unknownLocation")
  const lastActive = t("auth.security.sessions.activeAgo", { time: format.relativeTime(session.updatedAt, dataUpdatedAt) })
  const activity = isCurrent ? t("auth.security.sessions.activeNow") : lastActive
  const details = [location, session.ipAddress, activity].filter(Boolean)

  return (
    <li>
      <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <SessionDeviceIcon session={session} />
          <FieldContent className="min-w-0">
            <FieldTitle className="flex-wrap">
              <span>{deviceName(session)}</span>
              {isCurrent && <Badge variant="accent">{t("auth.security.sessions.thisDevice")}</Badge>}
            </FieldTitle>
            <FieldDescription className="text-spec text-pretty wrap-anywhere">
              {details.join(t("auth.security.sessions.separator"))}
            </FieldDescription>
            <FieldDescription className="text-spec">{t("auth.security.sessions.signedIn", { date: session.createdAt })}</FieldDescription>
          </FieldContent>
        </div>
        {!isCurrent && <RevokeSession session={session} />}
      </Field>
    </li>
  )
}
