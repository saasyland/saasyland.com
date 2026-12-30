import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { License } from "~/src/modules/license/license.types"

import { Progress, ProgressLabel, ProgressValue } from "~/src/presentation/components/shadcn/progress"

export const MachinesUsed = ({
  machines,
}: {
  readonly machines: Extract<License["currentMachines"], { outcome: typeof READ_OUTCOME.READY }>
}): JSX.Element => {
  const t = useTranslations("pages.license.activations")
  const { activations, limitActivations } = machines
  const used = activations.length

  if (typeof limitActivations === "number") {
    return (
      <Progress className="max-w-md gap-2 **:data-[slot=progress-indicator]:bg-ring" maxValue={limitActivations} value={used}>
        <ProgressLabel className="text-body-sm font-normal text-muted-foreground">{t("slots")}</ProgressLabel>
        <ProgressValue className="text-body-sm text-foreground">{() => t("count", { limit: limitActivations, used })}</ProgressValue>
      </Progress>
    )
  }

  return <p className="text-body-sm text-muted-foreground">{t("unlimited", { used })}</p>
}
