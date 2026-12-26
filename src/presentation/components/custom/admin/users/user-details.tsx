import type { JSX, ReactNode } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { isRole } from "~/src/integrations/better-auth/auth.access"

import { getUserQuery } from "~/src/modules/user/use-cases/get-user"
import { ADMIN_USER_DETAILS } from "~/src/modules/user/user.constants"
import { getUserStatus } from "~/src/modules/user/user.utils"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { DetailRow } from "~/src/presentation/components/custom/admin/detail-row"
import { UserStatusBadge } from "~/src/presentation/components/custom/admin/users/user-status-badge"

type UserDetail = (typeof ADMIN_USER_DETAILS)[number]

const route = getRouteApi("/admin/users/$userId")

export const UserDetails = (): JSX.Element => {
  const t = useTranslations()

  const { userId } = route.useParams()
  const user = useSuspenseQuery(getUserQuery({ userId })).data

  const values: Record<UserDetail, ReactNode> = {
    createdAt: t("dates.dateTime", { value: user.createdAt }),
    emailVerified: user.emailVerified ? t("pages.admin.users.table.booleans.yes") : t("pages.admin.users.table.booleans.no"),
    role: isRole(user.role) ? t(`pages.admin.users.filters.role.options.${user.role}`) : user.role,
    status: <UserStatusBadge status={getUserStatus(user)} />,
    timezone: user.timezone,
    twoFactorEnabled: user.twoFactorEnabled ? t("pages.admin.users.table.booleans.yes") : t("pages.admin.users.table.booleans.no"),
    updatedAt: t("dates.dateTime", { value: user.updatedAt }),
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("pages.admin.users.profile.details")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="divide-y divide-border text-sm">
          {ADMIN_USER_DETAILS.map((detail) => (
            <DetailRow key={detail} term={t(`pages.admin.users.table.headers.${detail}`)}>
              {values[detail]}
            </DetailRow>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}
