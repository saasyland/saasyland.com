import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import type { License } from "~/src/modules/license/license.types"

import { LICENSE_MACHINES_GRID_ID, useActivationColumns } from "~/src/presentation/components/custom/app/license/activation-columns"
import { LicenseActivationActions } from "~/src/presentation/components/custom/app/license/license-activation-actions"
import { MachinesUsed } from "~/src/presentation/components/custom/app/license/machines-used"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"
import { UnavailableNotice } from "~/src/presentation/components/custom/feedback/unavailable-notice"

interface LicensedMachinesProps {
  readonly machines: License["currentMachines"]
}

export const LicensedMachines = ({ machines }: LicensedMachinesProps): JSX.Element => {
  const t = useTranslations("pages.license.activations")
  const columns = useActivationColumns()

  if (machines.outcome === READ_OUTCOME.UNAVAILABLE) {
    return (
      <UnavailableNotice description={t("unavailable.description", { limit: machines.limitActivations })} title={t("unavailable.title")} />
    )
  }

  return (
    <>
      <MachinesUsed limit={machines.limitActivations} used={machines.activations.length} />
      <DataGrid
        columns={columns}
        data={machines.activations}
        empty={t("none")}
        emptyDescription={t("noneDescription")}
        id={LICENSE_MACHINES_GRID_ID}
        isCompact
        label={t("title")}
        rowActions={LicenseActivationActions}
      />
    </>
  )
}
