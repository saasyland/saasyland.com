import { type JSX, useMemo } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { API_ENDPOINT } from "@saasyland/stack/api"
import { type CellContext, createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import type { DataGridColumn } from "~/src/presentation/components/custom/data-grid"
import { DATA_GRID_ACTIONS_SIZE } from "~/src/presentation/components/custom/data-grid-pending"

const LICENSE_MACHINE_COLUMN_SIZES = {
  activated: 220,
  machine: 240,
  platform: 200,
} as const

export type Activation = models.LicenseKeyActivationBase

export const LICENSE_MACHINES_GRID_ID = "license-machines"

const platformSchema = API_ENDPOINT.ACTIVATE.request.shape.body.pick({ platform: true })

const PLATFORM_COLUMN_ID = "platform"

const ACTIVATED_COLUMN_ID = "activated"

const FULL_GRID_WIDTH =
  LICENSE_MACHINE_COLUMN_SIZES.machine +
  LICENSE_MACHINE_COLUMN_SIZES.platform +
  LICENSE_MACHINE_COLUMN_SIZES.activated +
  DATA_GRID_ACTIONS_SIZE

const PlatformName = ({ activation }: { readonly activation: Activation }): string => {
  const t = useTranslations("pages.license.activations")
  const platform = platformSchema.safeParse(activation.meta).data?.platform

  if (platform === undefined) {
    return t("unknownPlatform")
  }

  return t(`platforms.${platform}`)
}

const ActivationDate = ({ value }: { readonly value: Date }): string => {
  const t = useTranslations("auth.dates")

  return t("dateTime", { value })
}

const MachineCell = ({ getValue, row, table }: CellContext<DataGridFeatures, Activation, string>): JSX.Element => {
  const isNarrow = table.getColumn(PLATFORM_COLUMN_ID)?.getIsVisible() === false

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-sm font-medium wrap-anywhere text-foreground">{getValue()}</span>
      {isNarrow && (
        <>
          <span className="text-sm text-muted-foreground">
            <PlatformName activation={row.original} />
          </span>
          <span className="text-sm text-muted-foreground">
            <ActivationDate value={row.getValue<Date>(ACTIVATED_COLUMN_ID)} />
          </span>
        </>
      )}
    </div>
  )
}

const PlatformCell = ({ row }: CellContext<DataGridFeatures, Activation>): JSX.Element => (
  <span className="text-sm text-muted-foreground">
    <PlatformName activation={row.original} />
  </span>
)

const ActivatedCell = ({ getValue }: CellContext<DataGridFeatures, Activation, Date>): JSX.Element => (
  <span className="text-sm text-muted-foreground">
    <ActivationDate value={getValue()} />
  </span>
)

const columnHelper = createColumnHelper<DataGridFeatures, Activation>()

export const useActivationColumns = (): DataGridColumn<Activation>[] => {
  const t = useTranslations("pages.license.activations.columns")

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("label", {
          cell: MachineCell,
          header: t("machine"),
          meta: { pinned: DATA_GRID_PIN.START },
          size: LICENSE_MACHINE_COLUMN_SIZES.machine,
        }),
        columnHelper.display({
          cell: PlatformCell,
          header: t("platform"),
          id: PLATFORM_COLUMN_ID,
          meta: { minGridWidth: FULL_GRID_WIDTH },
          size: LICENSE_MACHINE_COLUMN_SIZES.platform,
        }),
        columnHelper.accessor((row) => new Date(row.created_at), {
          cell: ActivatedCell,
          header: t("activated"),
          id: ACTIVATED_COLUMN_ID,
          meta: { minGridWidth: FULL_GRID_WIDTH },
          size: LICENSE_MACHINE_COLUMN_SIZES.activated,
        }),
      ]),
    [t],
  )
}
