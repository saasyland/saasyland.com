import { useMemo } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { ActivationMachine } from "~/src/presentation/components/custom/app/license/activation-machine"
import { ActivationPlatform } from "~/src/presentation/components/custom/app/license/activation-platform"
import { DeactivateActivationButton } from "~/src/presentation/components/custom/app/license/deactivate-activation-button"
import { DataGridDateTimeCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-time-cell"

import { LICENSE_MACHINE_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/license"

export const LICENSE_MACHINES_GRID_ID = "license-machines"

const PLATFORM_COLUMN_ID = "platform"

const FULL_GRID_WIDTH =
  LICENSE_MACHINE_COLUMN_SIZES.machine + LICENSE_MACHINE_COLUMN_SIZES.platform + LICENSE_MACHINE_COLUMN_SIZES.activated + TABLE.ACTIONS_SIZE

const columnHelper = createColumnHelper<Table["features"], models.LicenseKeyActivationBase>()

export const useActivationColumns = (): Table<models.LicenseKeyActivationBase>["columnDef"][] => {
  const t = useTranslations("pages.license.activations.columns")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("label", {
          cell: ({ row, table }) => (
            <ActivationMachine activation={row.original} isNarrow={table.getColumn(PLATFORM_COLUMN_ID)?.getIsVisible() === false} />
          ),

          header: t("machine"),
          meta: { pinned: TABLE.PIN.START },
          size: LICENSE_MACHINE_COLUMN_SIZES.machine,
        }),
        columnHelper.display({
          cell: ({ row }) => <ActivationPlatform activation={row.original} />,
          header: t("platform"),
          id: PLATFORM_COLUMN_ID,
          meta: { minGridWidth: FULL_GRID_WIDTH },
          size: LICENSE_MACHINE_COLUMN_SIZES.platform,
        }),
        columnHelper.accessor((row) => row.created_at, {
          cell: ({ getValue }) => <DataGridDateTimeCell date={getValue()} />,
          header: t("activated"),
          id: "activated",
          meta: { minGridWidth: FULL_GRID_WIDTH },
          size: LICENSE_MACHINE_COLUMN_SIZES.activated,
        }),
        columnHelper.display({ cell: ({ row }) => <DeactivateActivationButton activation={row.original} />, id: TABLE.ACTIONS_COLUMN_ID }),
      ]),
    [t],
  )
}
