import { type JSX, Suspense } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import type { LicenseTier } from "~/src/modules/license/license.constants"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Progress, ProgressLabel, ProgressValue } from "~/src/presentation/components/shadcn/progress"

import {
  type Activation,
  LICENSE_MACHINES_GRID_ID,
  useActivationColumns,
} from "~/src/presentation/components/custom/app/activation-columns"
import { DeactivateActivationButton } from "~/src/presentation/components/custom/app/deactivate-activation-button"
import { LicenseActivationsPending } from "~/src/presentation/components/custom/app/license-activations-pending"
import { hasIssuedKey } from "~/src/presentation/components/custom/app/license-summary"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"

interface LicenseActivationsProps {
  readonly polarLicenseKeyId: string
  readonly tier: LicenseTier
}

const ActivationsUnavailable = ({ limit }: Readonly<{ limit: number }>): JSX.Element => {
  const t = useTranslations("pages.license.activations.unavailable")

  return (
    <output className="block rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-sm">
      <span className="block font-medium text-foreground">{t("title")}</span>
      <span className="mt-1 block text-muted-foreground">{t("description", { limit })}</span>
    </output>
  )
}

const MachinesUsed = ({ limit, used }: { readonly limit: number | null; readonly used: number }): JSX.Element => {
  const t = useTranslations("pages.license.activations")

  if (limit === null) {
    return <p className="text-body-sm text-muted-foreground">{t("unlimited", { used })}</p>
  }

  return (
    <Progress className="max-w-md gap-2 **:data-[slot=progress-indicator]:bg-ring" maxValue={limit} value={used}>
      <ProgressLabel className="text-body-sm font-normal text-muted-foreground">{t("slots")}</ProgressLabel>
      <ProgressValue className="text-body-sm text-foreground">{() => t("count", { limit, used })}</ProgressValue>
    </Progress>
  )
}

const FreeSlot = ({ row }: { readonly row: Activation }): JSX.Element | undefined => {
  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (!hasIssuedKey(license)) {
    return
  }

  return (
    <div className="flex justify-end">
      <DeactivateActivationButton
        activationId={row.id}
        machine={row.label}
        polarLicenseKeyId={license.polarLicenseKeyId}
        tier={license.tier}
      />
    </div>
  )
}

const ActivationsCard = (issued: LicenseActivationsProps): JSX.Element => {
  const t = useTranslations("pages.license.activations")
  const columns = useActivationColumns()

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
        {"unavailable" in machines && <ActivationsUnavailable limit={machines.limitActivations} />}
        {!("unavailable" in machines) && <MachinesUsed limit={machines.limitActivations} used={machines.activations.length} />}
        {!("unavailable" in machines) && (
          <DataGrid
            columns={columns}
            data={machines.activations}
            empty={t("none")}
            emptyDescription={t("noneDescription")}
            id={LICENSE_MACHINES_GRID_ID}
            isCompact
            label={t("title")}
            rowActions={FreeSlot}
          />
        )}
      </CardContent>
    </Card>
  )
}

export const LicenseActivations = (issued: LicenseActivationsProps): JSX.Element => (
  <Suspense fallback={<LicenseActivationsPending />}>
    <ActivationsCard {...issued} />
  </Suspense>
)
