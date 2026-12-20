import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { UserWithdrawalList } from "~/src/presentation/components/custom/admin/users/user-withdrawal-list"

export const UserWithdrawals = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.license.withdrawals")

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <UserWithdrawalList />
      </CardContent>
    </Card>
  )
}
