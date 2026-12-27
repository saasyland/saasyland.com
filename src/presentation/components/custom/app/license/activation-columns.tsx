import { useMemo } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { ACTIONS_COLUMN_ID, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { DATA_GRID_ACTIONS_SIZE } from "~/src/modules/_core/constants/data-grid"

import { ActivationMachine } from "~/src/presentation/components/custom/app/license/activation-machine"
import { ActivationPlatform } from "~/src/presentation/components/custom/app/license/activation-platform"
import { LicenseActivationActions } from "~/src/presentation/components/custom/app/license/license-activation-actions"
import { DataGridDateTimeCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-time-cell"

const LICENSE_MACHINE_COLUMN_SIZES = {
  activated: 220,
  machine: 240,
  platform: 200,
} as const

export type Activation = models.LicenseKeyActivationBase

export const LICENSE_MACHINES_GRID_ID = "license-machines"

const PLATFORM_COLUMN_ID = "platform"

const FULL_GRID_WIDTH =
  LICENSE_MACHINE_COLUMN_SIZES.machine +
  LICENSE_MACHINE_COLUMN_SIZES.platform +
  LICENSE_MACHINE_COLUMN_SIZES.activated +
  DATA_GRID_ACTIONS_SIZE

const columnHelper = createColumnHelper<DataGridFeatures, Activation>()

export const useActivationColumns = (): DataGridColumn<Activation>[] => {
  const t = useTranslations("pages.license.activations.columns")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("label", {
          cell: ({ row, table }) => (
            <ActivationMachine activation={row.original} isNarrow={table.getColumn(PLATFORM_COLUMN_ID)?.getIsVisible() === false} />
          ),

          header: t("machine"),
          meta: { pinned: DATA_GRID_PIN.START },
          size: LICENSE_MACHINE_COLUMN_SIZES.machine,
        }),
        columnHelper.display({
          cell: ({ row }) => <ActivationPlatform activation={row.original} />,
          header: t("platform"),
          id: PLATFORM_COLUMN_ID,
          meta: { minGridWidth: FULL_GRID_WIDTH },
          size: LICENSE_MACHINE_COLUMN_SIZES.platform,
        }),
        columnHelper.accessor((row) => new Date(row.created_at), {
          cell: ({ getValue }) => <DataGridDateTimeCell date={getValue()} />,
          header: t("activated"),
          id: "activated",
          meta: { minGridWidth: FULL_GRID_WIDTH },
          size: LICENSE_MACHINE_COLUMN_SIZES.activated,
        }),
        columnHelper.display({ cell: ({ row }) => <LicenseActivationActions activation={row.original} />, id: ACTIONS_COLUMN_ID }),
      ]),
    [t],
  )
}
