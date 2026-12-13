import { type JSX, useMemo } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { API_ENDPOINT } from "@saasyland/stack/api"
import { type CellContext, createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_PIN, type DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"

import { LICENSE_MACHINE_COLUMN_SIZES } from "~/src/data/license"

import type { DataGridColumn } from "~/src/presentation/components/custom/data-grid"

export type Activation = models.LicenseKeyActivationBase

export const LICENSE_MACHINES_GRID_ID = "license-machines"

const platformSchema = API_ENDPOINT.ACTIVATE.request.shape.body.pick({ platform: true })

const MachineCell = ({ getValue }: CellContext<DataGridFeatures, Activation, string>): JSX.Element => (
  <span className="text-sm font-medium wrap-anywhere text-foreground">{getValue()}</span>
)

const PlatformCell = ({ row }: CellContext<DataGridFeatures, Activation>): JSX.Element => {
  const t = useTranslations("pages.license.activations")
  const platform = platformSchema.safeParse(row.original.meta).data?.platform

  return (
    <span className="text-sm text-muted-foreground">
      {platform === undefined && t("unknownPlatform")}
      {platform !== undefined && t(`platforms.${platform}`)}
    </span>
  )
}

const ActivatedCell = ({ getValue }: CellContext<DataGridFeatures, Activation, Date>): JSX.Element => {
  const t = useTranslations("auth.dates")

  return <span className="text-sm text-muted-foreground">{t("dateTime", { value: getValue() })}</span>
}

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
        columnHelper.display({ cell: PlatformCell, header: t("platform"), id: "platform", size: LICENSE_MACHINE_COLUMN_SIZES.platform }),
        columnHelper.accessor((row) => new Date(row.created_at), {
          cell: ActivatedCell,
          header: t("activated"),
          id: "activated",
          size: LICENSE_MACHINE_COLUMN_SIZES.activated,
        }),
      ]),
    [t],
  )
}
