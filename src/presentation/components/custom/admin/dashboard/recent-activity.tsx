import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { History } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { AUDIT_LOG_ACTION_TARGETS, AUDIT_LOG_TARGET } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

import { DASHBOARD_LIST_CLASS } from "~/src/presentation/components/custom/admin/dashboard/panel-card-pending"
import { ViewAllLink } from "~/src/presentation/components/custom/admin/dashboard/view-all-link"
import { AUDIT_LOG_ACTION_BADGES } from "~/src/presentation/components/custom/admin/users/audit-log-columns"
import { RelativeTime } from "~/src/presentation/components/custom/relative-time"

import { ROUTES } from "~/src/routes"

type ActivityEntry = AuditLog["listRow"]

const TARGET_LINK_CLASS =
  "truncate rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

const ActivityTarget = ({ entry }: { readonly entry: ActivityEntry }): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log.table")
  const kind = AUDIT_LOG_ACTION_TARGETS[entry.action]

  if (kind !== AUDIT_LOG_TARGET.ACCOUNT) {
    return (
      <span className="flex min-w-0 items-baseline gap-1.5">
        <span className="shrink-0 font-medium text-foreground">{t(`targets.${kind}`)}</span>
        <span className="truncate font-mono text-spec text-muted-foreground">{entry.targetId}</span>
      </span>
    )
  }

  if (!entry.target) {
    return <span className="truncate text-muted-foreground">{t("deletedAccount")}</span>
  }

  return (
    <Link className={TARGET_LINK_CLASS} params={{ userId: entry.targetId }} to="/admin/users/$userId">
      {entry.target.name}
    </Link>
  )
}

const NoActivity = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log")

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <History />
        </EmptyMedia>
        <EmptyTitle>{t("empty")}</EmptyTitle>
        <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

export const RecentActivity = (): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.activity")
  const tLog = useTranslations("pages.admin.users.audit-log")

  const { data, dataUpdatedAt } = useSuspenseQuery(getAuditLogPageQuery({ pageSize: PREVIEW_PAGE_SIZE }))

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
        <CardAction>
          <ViewAllLink section={t("title")} to={ROUTES.ADMIN.USERS.AUDIT_LOG} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {data.rows.length === 0 && <NoActivity />}
        <ul className={DASHBOARD_LIST_CLASS}>
          {data.rows.map((entry) => (
            <li className="items-start" key={entry.id}>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 items-center gap-2 text-body-sm">
                  <Badge variant={AUDIT_LOG_ACTION_BADGES[entry.action]}>{tLog(`actions.${entry.action}`)}</Badge>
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
