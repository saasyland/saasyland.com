import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { License } from "~/src/modules/license/license.types"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"

import { Progress, ProgressLabel, ProgressValue } from "~/src/presentation/components/shadcn/progress"

export const MachineUsage = ({ polarLicenseKeyId, tier }: License["issuedKey"]): JSX.Element => {
  const t = useTranslations("pages.license.summary")

  const machines = useSuspenseQuery(licenseActivationsQuery({ polarLicenseKeyId, tier })).data

  if (machines.outcome === READ_OUTCOME.UNAVAILABLE) {
    return <p className="text-body-sm text-pretty text-muted-foreground">{t("machinesUnavailable")}</p>
  }

  const used = machines.activations.length
  const limit = machines.limitActivations

  if (typeof limit === "number") {
    return (
      <Progress className="gap-2 **:data-[slot=progress-indicator]:bg-ring" maxValue={limit} value={used}>
        <ProgressLabel className="text-body-sm font-normal text-muted-foreground">{t("machines")}</ProgressLabel>
        <ProgressValue className="text-body-sm text-foreground">{() => t("machinesUsed", { limit, used })}</ProgressValue>
      </Progress>
    )
  }

  return <p className="text-body-sm text-muted-foreground">{t("machinesUnlimited", { used })}</p>
}
