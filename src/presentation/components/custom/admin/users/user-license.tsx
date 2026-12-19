import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { userLicenseQuery } from "~/src/modules/license/use-cases/get-user-license"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { UserLicenseActions } from "~/src/presentation/components/custom/admin/users/user-license-actions"
import { UserLicenseDetails } from "~/src/presentation/components/custom/admin/users/user-license-details"
import { UserLicenseResendButton } from "~/src/presentation/components/custom/admin/users/user-license-resend-button"
import { UserLicenseRevokeButton } from "~/src/presentation/components/custom/admin/users/user-license-revoke-button"

const route = getRouteApi("/admin/users/$userId")

export const UserLicense = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.license")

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
        {license === undefined && <p className="text-sm text-muted-foreground">{t("none")}</p>}
        {license !== undefined && <UserLicenseDetails license={license} />}
      </CardContent>
      {license?.status === LICENSE_STATUS.ACTIVE && (
        <UserLicenseActions>
          <UserLicenseResendButton />
          <UserLicenseRevokeButton tier={license.tier} />
        </UserLicenseActions>
      )}
    </Card>
  )
}
