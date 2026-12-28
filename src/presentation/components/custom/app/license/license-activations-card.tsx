import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { License } from "~/src/modules/license/license.types"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { LICENSE_MACHINES_GRID_ID, useActivationColumns } from "~/src/presentation/components/custom/app/license/activation-columns"
import { MachinesUsed } from "~/src/presentation/components/custom/app/license/machines-used"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"
import { UnavailableNotice } from "~/src/presentation/components/custom/feedback/unavailable-notice"

export const LicenseActivationsCard = (license: License["issuedKey"]): JSX.Element => {
  const t = useTranslations("pages.license.activations")
  const columns = useActivationColumns()

  const machines = useSuspenseQuery(licenseActivationsQuery(license)).data

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {machines.outcome === READ_OUTCOME.UNAVAILABLE && (
          <UnavailableNotice
            description={t("unavailable.description", { limit: machines.limitActivations })}
            title={t("unavailable.title")}
          />
        )}
        {machines.outcome === READ_OUTCOME.READY && (
          <>
            <MachinesUsed machines={machines} />
            <DataGrid
              columns={columns}
              data={machines.activations}
              empty={t("none")}
              emptyDescription={t("noneDescription")}
              id={LICENSE_MACHINES_GRID_ID}
              isCompact
              label={t("title")}
            />
          </>
        )}
      </CardContent>
    </Card>
  )
}
