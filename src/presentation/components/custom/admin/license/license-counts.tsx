import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "use-intl/react"

import { LICENSE_STATUSES } from "~/src/modules/license/license.constants"
import { licenseCountsQuery } from "~/src/modules/license/use-cases/get-license-counts"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { DASHBOARD_LIST_CLASS } from "~/src/presentation/components/custom/admin/dashboard/panel-card-pending"

export const LicenseCounts = (): JSX.Element => {
  const t = useTranslations()
  const format = useFormatter()

  const { rows } = useSuspenseQuery(licenseCountsQuery).data

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("dashboard.license.licenses.title")}</h2>
        </CardTitle>
        <CardDescription>{t("dashboard.license.licenses.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul aria-label={t("dashboard.license.licenses.title")} className={DASHBOARD_LIST_CLASS}>
          {rows.map((row) => (
            <li className="flex-wrap items-center justify-between" key={row.id}>
              <span className="text-body-sm font-medium text-foreground">{t(`components.custom.pricing.tiers.${row.tier}.name`)}</span>
              <dl className="flex gap-5">
                {LICENSE_STATUSES.map((status) => (
                  <div className="flex flex-col items-end" key={status}>
                    <dt className="text-spec text-muted-foreground">{t(`dashboard.license.licenses.status.${status}`)}</dt>
                    <dd className="text-body-sm font-medium text-foreground tabular-nums">{format.number(row[status])}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
