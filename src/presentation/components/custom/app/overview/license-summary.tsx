import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { licenseSummaryStatus } from "~/src/modules/license/license.utils"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"
import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/src/presentation/components/shadcn/card"

import { LicenseSummaryEmpty } from "~/src/presentation/components/custom/app/overview/license-summary-empty"
import { LicenseSummaryUsage } from "~/src/presentation/components/custom/app/overview/license-summary-usage"

import { ROUTES } from "~/src/routes"

const STATUS_BADGES: Record<License["summaryStatus"], BadgeVariant> = {
  [LICENSE.STATUS.ACTIVE]: "accent",
  [LICENSE.STATUS.REFUNDED]: "destructive",
  [LICENSE.STATUS.REVOKED]: "destructive",
  [LICENSE.KEY.PENDING]: "warning",
}

export const LicenseSummary = (): JSX.Element => {
  const t = useTranslations()

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (license) {
    const status = licenseSummaryStatus(license)

    return (
      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle>
            <h2>{t("pages.license.summary.title")}</h2>
          </CardTitle>
          <CardDescription>{t(`components.custom.pricing.tiers.${license.tier}.name`)}</CardDescription>
          <CardAction>
            <Badge variant={STATUS_BADGES[status]}>{t(`pages.license.statusCard.${status}`)}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-end gap-3">
          <LicenseSummaryUsage license={license} />
        </CardContent>
        <CardFooter>
          <LinkButton size="sm" to={ROUTES.APP.LICENSE} variant="outline">
            {t("pages.license.statusCard.action")}
          </LinkButton>
        </CardFooter>
      </Card>
    )
  }

  return <LicenseSummaryEmpty />
}
