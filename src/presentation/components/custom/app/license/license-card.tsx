import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { LicenseCardInactive } from "~/src/presentation/components/custom/app/license/license-card-inactive"
import { LicenseCardKey } from "~/src/presentation/components/custom/app/license/license-card-key"

export const LicenseCard = (): JSX.Element | undefined => {
  const t = useTranslations("pages.license")

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("issued")}</h2>
          </CardTitle>
          <CardDescription>{t("usage")}</CardDescription>
        </CardHeader>
        <CardContent>
          {license.status === LICENSE_STATUS.ACTIVE ? <LicenseCardKey /> : <LicenseCardInactive status={license.status} />}
        </CardContent>
      </Card>
    )
  }
}
