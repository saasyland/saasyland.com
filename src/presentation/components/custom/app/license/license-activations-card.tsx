import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import type { LicenseTier } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { LicensedMachines } from "~/src/presentation/components/custom/app/license/licensed-machines"

interface LicenseActivationsCardProps {
  readonly polarLicenseKeyId: NonNullable<License["select"]["polarLicenseKeyId"]>
  readonly tier: LicenseTier
}

export const LicenseActivationsCard = (issued: LicenseActivationsCardProps): JSX.Element => {
  const t = useTranslations("pages.license.activations")

  const machines = useSuspenseQuery(licenseActivationsQuery(issued)).data

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <LicensedMachines machines={machines} />
      </CardContent>
    </Card>
  )
}
