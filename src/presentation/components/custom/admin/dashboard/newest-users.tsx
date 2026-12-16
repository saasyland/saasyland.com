import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { UsersRound } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import { USER_STATUS } from "~/src/modules/user/user.constants"
import { getUserInitials, getUserStatus } from "~/src/modules/user/user.utils"

import { Avatar, AvatarFallback, AvatarImage } from "~/src/presentation/components/shadcn/avatar"
import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/src/presentation/components/shadcn/empty"

import { DASHBOARD_LIST_CLASS } from "~/src/presentation/components/custom/admin/dashboard/panel-card-pending"
import { ViewAllLink } from "~/src/presentation/components/custom/admin/dashboard/view-all-link"
import { USER_STATUS_BADGES } from "~/src/presentation/components/custom/admin/users/user-status-badge"
import { RelativeTime } from "~/src/presentation/components/custom/relative-time"

import { ROUTES } from "~/src/routes"

const NAME_LINK_CLASS =
  "truncate rounded-sm text-body-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

const NoUsers = (): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.users.empty")

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <UsersRound />
        </EmptyMedia>
        <EmptyTitle>{t("title")}</EmptyTitle>
        <EmptyDescription>{t("description")}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

export const NewestUsers = (): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard.users")

  const { data, dataUpdatedAt } = useSuspenseQuery(getUsersPageQuery({ pageSize: PREVIEW_PAGE_SIZE }))

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
        <CardAction>
          <ViewAllLink section={t("title")} to={ROUTES.ADMIN.USERS.ALL} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {data.rows.length === 0 && <NoUsers />}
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
                  <Link className={NAME_LINK_CLASS} params={{ userId: user.id }} to="/admin/users/$userId">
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
