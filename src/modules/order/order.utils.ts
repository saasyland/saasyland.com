import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { type SQL, inArray, sql } from "drizzle-orm"
import * as zod from "zod"

import { polarDashboardUrl } from "~/src/integrations/polar/polar.utils"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { COUNTRIES, type CountryCode } from "~/src/modules/_core/constants/country"
import type { CurrencyCode } from "~/src/modules/_core/constants/currency"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { currencyCodeField, localeField } from "~/src/modules/_core/utils/zod-fields"
import { ORDER_CHECKOUT_METADATA, REVENUE_ORDER_STATUSES } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { user } from "~/src/modules/user/user.schema"

export const polarOrderUrl = (orderId: Order["select"]["id"]): string =>
  polarDashboardUrl({ path: ["sales", orderId], server: env.POLAR_SERVER })

const orderLocaleSchema = zod.object({ [ORDER_CHECKOUT_METADATA.LOCALE]: localeField })

export const orderLocale = (metadata: unknown): SupportedLocale => {
  const parsed = orderLocaleSchema.safeParse(metadata)

  return parsed.success ? parsed.data.locale : I18N.DEFAULT_LOCALE
}

export const netAmount: SQL<number> = sql<number>`coalesce(sum(${order.totalAmount} - ${order.refundedAmount}), 0)`.mapWith(Number)

export const countsAsRevenue: SQL = inArray(order.status, REVENUE_ORDER_STATUSES)

export const accountId = sql<string>`${user.id}`.as("account_id")

export interface Money {
  readonly amount: number
  readonly currency: CurrencyCode
}

export const moneyOf = ({ code, minorUnits }: { readonly code: string; readonly minorUnits: number }): Money => {
  const currency = currencyCodeField.parse(code)

  return { amount: fromMinorUnits({ currency, minorUnits }), currency }
}

export const revenueByCurrency = (rows: readonly { readonly currency: string; readonly net: number }[]): Money[] =>
  rows
    .map(({ currency, net }) => moneyOf({ code: currency, minorUnits: net }))
    .toSorted((first, second) => first.currency.localeCompare(second.currency))

export const billingCountryOf = (code: string | null | undefined): CountryCode | undefined =>
  COUNTRIES.find(({ alpha2 }) => alpha2 === code)?.alpha2

export interface OrderDiscount {
  readonly amount: Money
  readonly code: string | null
  readonly id: string
  readonly name: string | null
}

interface MirroredDiscount {
  readonly currency: string
  readonly discountAmount: number | null
  readonly discountCode: string | null
  readonly discountId: string | null
  readonly discountName: string | null
}

const discountSchema = zod
  .object({
    currency: zod.string(),
    discountAmount: zod.number(),
    discountCode: zod.string().nullable(),
    discountId: zod.string(),
    discountName: zod.string().nullable(),
  })
  .transform(({ currency, discountAmount, discountCode, discountId, discountName }): OrderDiscount => ({
    amount: moneyOf({ code: currency, minorUnits: discountAmount }),
    code: discountCode,
    id: discountId,
    name: discountName,
  }))

export const orderDiscountOf = (discount: MirroredDiscount): OrderDiscount | undefined => discountSchema.safeParse(discount).data
