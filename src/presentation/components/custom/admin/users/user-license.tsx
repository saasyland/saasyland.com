import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { LICENSE } from "~/src/modules/license/license.constants"
import { userLicenseQuery } from "~/src/modules/license/use-cases/get-user-license"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { UserLicenseDetails } from "~/src/presentation/components/custom/admin/users/user-license-details"
import { UserLicenseResendButton } from "~/src/presentation/components/custom/admin/users/user-license-resend-button"
import { UserLicenseRevokeButton } from "~/src/presentation/components/custom/admin/users/user-license-revoke-button"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.USERS.USER)

export const UserLicense = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.license")
  const can = usePermission()

  const { userId } = route.useParams()
  const { license } = useSuspenseQuery(userLicenseQuery({ userId })).data

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {license ? <UserLicenseDetails license={license} /> : <p className="text-sm text-muted-foreground">{t("none")}</p>}
      </CardContent>
      {license?.status === LICENSE.STATUS.ACTIVE && can({ license: ["resend", "revoke"] }) && (
        <CardFooter className="flex-wrap gap-2">
          <UserLicenseResendButton />
          <UserLicenseRevokeButton tier={license.tier} />
        </CardFooter>
      )}
    </Card>
  )
}
