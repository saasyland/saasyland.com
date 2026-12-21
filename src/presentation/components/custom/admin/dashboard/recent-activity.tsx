import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"

import { ActivityTarget } from "~/src/presentation/components/custom/admin/dashboard/activity-target"
import { DashboardCardHeader } from "~/src/presentation/components/custom/admin/dashboard/dashboard-card-header"
import { DASHBOARD_LIST_CLASS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-styles"
import { RecentActivityEmpty } from "~/src/presentation/components/custom/admin/dashboard/recent-activity-empty"
import { RelativeTime } from "~/src/presentation/components/custom/admin/dashboard/relative-time"
import { AuditLogActionBadge } from "~/src/presentation/components/custom/admin/users/audit-log-action-badge"

import { ROUTES } from "~/src/routes"

export const RecentActivity = (): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.activity")
  const tLog = useTranslations("pages.admin.users.audit-log")

  const { data, dataUpdatedAt } = useSuspenseQuery(getAuditLogPageQuery({ pageSize: PREVIEW_PAGE_SIZE }))

  return (
    <Card>
      <DashboardCardHeader description={t("description")} title={t("title")} to={ROUTES.ADMIN.USERS.AUDIT_LOG} />
      <CardContent className="flex flex-1 flex-col">
        {data.rows.length === 0 && <RecentActivityEmpty />}
        <ul className={DASHBOARD_LIST_CLASS}>
          {data.rows.map((entry) => (
            <li className="items-start" key={entry.id}>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-body-sm">
                  <AuditLogActionBadge action={entry.action} />
                  <ActivityTarget entry={entry} />
                </div>
                <span className="truncate text-spec text-muted-foreground">
                  {t("by", { actor: entry.actor?.name ?? tLog("table.deletedAccount") })}
                </span>
              </div>
              <RelativeTime className="shrink-0 text-spec text-muted-foreground" date={entry.createdAt} now={dataUpdatedAt} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
