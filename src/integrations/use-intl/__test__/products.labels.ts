import { POLAR } from "~/src/integrations/polar/polar.constants"

export const PRODUCTS_LABELS = [
  { keys: POLAR.PRODUCT.STATUSES, labels: "pages.admin.products.table.statusLabels" },
  { keys: Object.values(POLAR.PRICE.TYPE).filter((type) => type !== POLAR.PRICE.TYPE.FIXED), labels: "pages.admin.products.table.prices" },
  { keys: Object.values(POLAR.RECURRING_INTERVAL), labels: "pages.admin.products.table.recurrence" },
]
