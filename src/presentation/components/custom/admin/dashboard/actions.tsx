import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useCanOpen } from "~/src/hooks/use-permissions"

import { ADMIN_DASHBOARD_ACTIONS } from "~/src/data/navigation"

import { LinkButton } from "~/src/presentation/components/shadcn/button"

export const DashboardActions = (): JSX.Element => {
  const t = useTranslations()
  const canOpen = useCanOpen()

  return (
    <>
      {ADMIN_DASHBOARD_ACTIONS.filter((action) => canOpen(action.to)).map((action) => (
        <LinkButton className="h-9 gap-2" to={action.to} key={action.to} size="sm" variant="outline">
          <action.icon aria-hidden className="size-4" />
          {t(action.label)}
        </LinkButton>
      ))}
    </>
  )
}
