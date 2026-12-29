import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { userWithdrawalsQuery } from "~/src/modules/withdrawal/use-cases/get-user-withdrawals"

import { UserWithdrawalStatement } from "~/src/presentation/components/custom/admin/users/user-withdrawal-statement"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.USERS.USER)

export const UserWithdrawalList = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.license.withdrawals")

  const { userId } = route.useParams()
  const { rows } = useSuspenseQuery(userWithdrawalsQuery({ userId })).data

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("none")}</p>
  }

  return (
    <ul className="divide-y divide-border">
      {rows.map((row) => (
        <UserWithdrawalStatement key={row.id} withdrawal={row} />
      ))}
    </ul>
  )
}
