import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { userWithdrawalsQuery } from "~/src/modules/withdrawal/use-cases/get-user-withdrawals"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { UserWithdrawalStatement } from "~/src/presentation/components/custom/admin/users/user-withdrawal-statement"

const route = getRouteApi("/admin/users/$userId")

export const UserWithdrawals = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.license.withdrawals")

  const { userId } = route.useParams()
  const { rows } = useSuspenseQuery(userWithdrawalsQuery({ userId })).data

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 && <p className="text-sm text-muted-foreground">{t("none")}</p>}
        {rows.length > 0 && (
          <ul className="divide-y divide-border">
            {rows.map((row) => (
              <UserWithdrawalStatement key={row.id} withdrawal={row} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
