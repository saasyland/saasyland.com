import { useTranslations } from "use-intl/react"

import { ORDERS, ORDERS_TOTAL } from "../../../lib/app-tour-orders"
import { DataGrid } from "../data-grid"
import { GridHeader } from "../grid-header"
import { HeaderCell } from "../header-cell"
import { PageTitle } from "../page-title"
import { SearchField } from "../search-field"
import { OrderRow } from "./order-row"

const COLUMNS = "grid-cols-[20px_190px_minmax(0,1fr)_110px_100px_150px]"

export function OrdersScene() {
  const t = useTranslations("pages.admin.orders")

  return (
    <div className="flex flex-col gap-8">
      <PageTitle description={t("description")} title={t("title")} />

      <DataGrid
        header={
          <GridHeader className={COLUMNS}>
            <HeaderCell isSortable>{t("table.headers.placedAt")}</HeaderCell>
            <HeaderCell>{t("table.headers.customer")}</HeaderCell>
            <HeaderCell>{t("table.headers.product")}</HeaderCell>
            <HeaderCell className="justify-end" isSortable>
              {t("table.headers.totalAmount")}
            </HeaderCell>
            <HeaderCell>{t("table.headers.status")}</HeaderCell>
          </GridHeader>
        }
        search={<SearchField placeholder={t("filters.search")} />}
        total={ORDERS_TOTAL}
      >
        {ORDERS.map((order, index) => (
          <OrderRow className={COLUMNS} index={index} key={order.id} order={order} />
        ))}
      </DataGrid>
    </div>
  )
}
