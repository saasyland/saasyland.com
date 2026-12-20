import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import { USER_STATUS } from "~/src/modules/user/user.constants"
import { getUserInitials, getUserStatus } from "~/src/modules/user/user.utils"

import { DASHBOARD_LIST_CLASS } from "~/src/presentation/theme/dashboard"
import { TEXT_LINK_CLASS } from "~/src/presentation/theme/typography"
import { USER_STATUS_BADGES } from "~/src/presentation/theme/user-badges"

import { cn } from "~/src/lib/cn"

import { Avatar, AvatarFallback, AvatarImage } from "~/src/presentation/components/shadcn/avatar"
import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Card, CardContent } from "~/src/presentation/components/shadcn/card"

import { DashboardCardHeader } from "~/src/presentation/components/custom/admin/dashboard/dashboard-card-header"
import { NewestUsersEmpty } from "~/src/presentation/components/custom/admin/dashboard/newest-users-empty"
import { RelativeTime } from "~/src/presentation/components/custom/admin/dashboard/relative-time"

import { ROUTES } from "~/src/routes"

export const NewestUsers = (): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.users")

  const { data, dataUpdatedAt } = useSuspenseQuery(getUsersPageQuery({ pageSize: PREVIEW_PAGE_SIZE }))

  return (
    <Card>
      <DashboardCardHeader description={t("description")} title={t("title")} to={ROUTES.ADMIN.USERS.ALL} />
      <CardContent className="flex flex-1 flex-col">
        {data.rows.length === 0 && <NewestUsersEmpty />}
        <ul className={DASHBOARD_LIST_CLASS}>
          {data.rows.map((user) => {
            const status = getUserStatus(user)

            return (
              <li className="items-center" key={user.id}>
                <Avatar className="size-8 border border-border">
                  {user.image !== null && <AvatarImage alt="" src={user.image} />}
                  <AvatarFallback className="bg-muted text-label font-semibold text-foreground">
                    {getUserInitials(user.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link className={cn("truncate text-body-sm", TEXT_LINK_CLASS)} params={{ userId: user.id }} to="/admin/users/$userId">
                    {user.name}
                  </Link>
                  <span className="truncate text-spec text-muted-foreground">{user.email}</span>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {status !== USER_STATUS.ACTIVE && <Badge variant={USER_STATUS_BADGES[status]}>{t(`status.${status}`)}</Badge>}
                  <RelativeTime className="text-spec text-muted-foreground" date={user.createdAt} now={dataUpdatedAt} />
                </div>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}
