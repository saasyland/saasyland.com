import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import { USER } from "~/src/modules/user/user.constants"
import { getUserInitials, getUserStatus } from "~/src/modules/user/user.utils"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Avatar, AvatarFallback, AvatarImage } from "~/src/presentation/components/shadcn/avatar"
import { Card, CardContent } from "~/src/presentation/components/shadcn/card"

import { DashboardCardHeader } from "~/src/presentation/components/custom/admin/dashboard/dashboard-card-header"
import { NewestUsersEmpty } from "~/src/presentation/components/custom/admin/dashboard/newest-users-empty"
import { UserStatusBadge } from "~/src/presentation/components/custom/admin/users/user-status-badge"

import { DASHBOARD_LIST_CLASS } from "~/src/presentation/styles/classes/dashboard"
import { TEXT_LINK_CLASS } from "~/src/presentation/styles/classes/links"

import { ROUTES } from "~/src/routes"

export const NewestUsers = (): JSX.Element => {
  const format = useFormat()
  const t = useTranslations("pages.admin.dashboard.users")

  const { readAt, rows } = useSuspenseQuery(getUsersPageQuery({ pageSize: PAGINATION.PAGE_SIZE.PREVIEW })).data

  return (
    <Card>
      <DashboardCardHeader description={t("description")} title={t("title")} to={ROUTES.ADMIN.USERS.ALL} />
      <CardContent className="flex flex-1 flex-col">
        {rows.length === 0 && <NewestUsersEmpty />}
        <ul className={DASHBOARD_LIST_CLASS}>
          {rows.map((user) => {
            const status = getUserStatus(user)

            return (
              <li className="items-center" key={user.id}>
                <Avatar className="size-8 border border-border">
                  {user.image && <AvatarImage alt="" src={user.image} />}
                  <AvatarFallback className="bg-muted text-label font-semibold text-foreground">
                    {getUserInitials(user.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link className={cn("truncate text-body-sm", TEXT_LINK_CLASS)} params={{ userId: user.id }} to={ROUTES.ADMIN.USERS.USER}>
                    {user.name}
                  </Link>
                  <span className="truncate text-spec text-muted-foreground">{user.email}</span>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {status !== USER.STATUS.ACTIVE && <UserStatusBadge status={status} />}
                  <time className="text-spec text-muted-foreground" dateTime={user.createdAt.toISOString()}>
                    {format.relativeTime(user.createdAt, readAt)}
                  </time>
                </div>
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}
