import { useCallback } from "react"

import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

type DiscountLabelled = Pick<Order["filterOptions"]["discounts"][number], "code" | "id" | "name">

export const useDiscountLabel = (): ((discount: DiscountLabelled) => string) => {
  const t = useTranslations("pages.admin.orders.discount")

  return useCallback(
    ({ code, id, name }: DiscountLabelled): string => {
      const title = name ?? id

      if (code === null) {
        return title
      }

      return t("withCode", { code, name: title })
    },
    [t],
  )
}
