import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { buyerRetentionQuery } from "~/src/modules/order/use-cases/get-buyer-retention"

import { RETENTION_GRID_ID, useRetentionColumns } from "~/src/presentation/components/custom/admin/analytics/retention-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"

export const BuyerRetention = (): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.retention")

  const columns = useRetentionColumns()

  const { rows } = useSuspenseQuery(buyerRetentionQuery).data

  return (
    <section className="flex flex-col gap-4">
      <div className="max-w-2xl">
        <h2 className="text-title text-foreground">{t("title")}</h2>
        <p className="mt-0.5 text-body-sm text-muted-foreground">{t("description")}</p>
      </div>

      <DataGrid columns={columns} data={rows} id={RETENTION_GRID_ID} label={t("title")} />
    </section>
  )
}
