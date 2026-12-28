import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"

export const DashboardActions = (): JSX.Element => {
  const t = useTranslations()
  const can = usePermission()

  return (
    <>
      {ADMIN_NAVIGATION.DASHBOARD_ACTIONS.filter(({ permission }) => can(permission)).map((action) => (
        <LinkButton className="h-9 gap-2" to={action.to} key={action.to} size="sm" variant="outline">
          <action.icon aria-hidden className="size-4" />
          {t(action.label)}
        </LinkButton>
      ))}
    </>
  )
}
