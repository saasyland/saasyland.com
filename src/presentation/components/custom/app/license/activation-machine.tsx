import type { JSX } from "react"

import type { models } from "@polar-sh/sdk/2026-10"

import { ActivationPlatform } from "~/src/presentation/components/custom/app/license/activation-platform"
import { DataGridDateTimeCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-time-cell"

interface ActivationMachineProps {
  readonly activation: models.LicenseKeyActivationBase
  readonly isNarrow: boolean
}

export const ActivationMachine = ({ activation, isNarrow }: ActivationMachineProps): JSX.Element => (
  <div className="flex min-w-0 flex-col gap-0.5">
    <span className="text-sm font-medium wrap-anywhere text-foreground">{activation.label}</span>
    {isNarrow && (
      <>
        <ActivationPlatform activation={activation} />
        <DataGridDateTimeCell date={activation.created_at} />
      </>
    )}
  </div>
)
