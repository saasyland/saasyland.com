import type { NumberFormatOptions } from "use-intl"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import type { Order } from "~/src/modules/order/order.types"

interface RevenueTrend {
  readonly current: number
  readonly numberFormat?: NumberFormatOptions
  readonly previous: number
}

export const netRevenueTrend = ({ currencies: [leading] }: Order["revenue"]): RevenueTrend => ({
  current: leading?.net ?? 0,
  numberFormat: { currency: leading?.currency ?? DEFAULT_CURRENCY_CODE, style: "currency" },
  previous: leading?.previous.net ?? 0,
})

export const paidOrdersTrend = ({ currencies }: Order["revenue"]): RevenueTrend => ({
  current: currencies.reduce((total, { orders }) => total + orders, 0),
  previous: currencies.reduce((total, { previous }) => total + previous.orders, 0),
})
