import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { ROLES, isRole } from "~/src/integrations/better-auth/auth.access"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { SETTINGS_TOKEN_CLASS } from "~/src/presentation/styles/classes/settings"

export const AccountPermissions = (): JSX.Element => {
  const t = useTranslations("components.custom.settings.account.permissions")

  const user = useSuspenseQuery(getCurrentSessionQuery).data?.user

  const permissions = isRole(user?.role) ? Object.entries(ROLES[user.role].statements) : []

  if (permissions.length === 0) {
    return <p className="mt-2 text-sm text-pretty text-foreground">{t("none")}</p>
  }

  return (
    <ul className="mt-2 flex flex-col gap-2">
      {permissions.map(([resource, actions]) => (
        <li className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-x-1.5" key={resource}>
          <code className="py-0.5 font-mono text-spec font-medium text-foreground">{resource}</code>
          <div className="flex flex-wrap gap-1.5">
            {actions.map((action) => (
              <code className={SETTINGS_TOKEN_CLASS} key={action}>
                {action}
              </code>
            ))}
          </div>
        </li>
      ))}
    </ul>
  )
}
