import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { type SQL, and, count, eq, gte, inArray, sql, sum } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { bucketOf } from "~/src/integrations/drizzle-orm/drizzle.time-series"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { polarDashboardUrl } from "~/src/integrations/polar/polar.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { COUNTRIES } from "~/src/modules/_core/constants/country"
import type { Country } from "~/src/modules/_core/types/country"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { ORDER } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"

export const polarOrderUrl = (orderId: Order["select"]["id"]): string =>
  polarDashboardUrl({ path: ["sales", orderId], server: env.POLAR_SERVER })

export const orderLocale = (metadata: models.Order["metadata"]): I18n["locale"] => {
  const parsed = orderZodSchemas.orderMetadata.safeParse(metadata)

  return parsed.success ? parsed.data.locale : I18N.DEFAULT_LOCALE
}

export const refundedWithTax: SQL<number> = sql<number>`(${order.refundedAmount} + coalesce(${order.refundedTaxAmount}, 0))`.mapWith(Number)

export const netAmount: SQL<number> = sql<number>`coalesce(sum(${order.totalAmount} - ${refundedWithTax}), 0)`.mapWith(Number)

export const countsAsRevenue: SQL = inArray(order.status, ORDER.REVENUE_STATUSES)

export const accountId = sql<string>`${user.id}`.as("account_id")

export const moneyOf = ({ code, minorUnits }: { readonly code: string; readonly minorUnits: number }) => {
  const currency = fieldsZodSchemas.currencyCode.parse(code)

  return { amount: fromMinorUnits({ currency, minorUnits }), currency }
}

export const revenueRows = ({ bucket, since }: TimeSeries["series"]) => {
  const placedIn = bucketOf({ bucket, column: order.placedAt })

  return db
    .select({
      bucket: placedIn,
      currency: order.currency,
      net: netAmount,
      orders: count(),
      refunded: sum(refundedWithTax).mapWith(Number),
      total: sum(order.totalAmount).mapWith(Number),
    })
    .from(order)
    .where(and(countsAsRevenue, gte(order.placedAt, since)))
    .groupBy(placedIn, order.currency)
}

export const revenueByCurrency = (rows: readonly { readonly currency: string; readonly net: number }[]): Order["money"][] =>
  rows
    .map(({ currency, net }) => moneyOf({ code: currency, minorUnits: net }))
    .toSorted((first, second) => first.currency.localeCompare(second.currency))

export const billingCountryOf = (code: string | null | undefined): Country["code"] | undefined =>
  COUNTRIES.find(({ alpha2 }) => alpha2 === code)?.alpha2

export const orderDiscountOf = (
  discount: Pick<Order["select"], "currency" | "discountAmount" | "discountCode" | "discountId" | "discountName">,
): Order["mirroredDiscount"] | undefined => orderZodSchemas.mirroredDiscount.safeParse(discount).data

export const orderDisputes = async (orderId: Order["select"]["id"]): Promise<readonly models.Dispute[]> => {
  const { items } = await polar.disputes.list({ order_id: orderId, sorting: [POLAR.DISPUTE.NEWEST_FIRST] })

  return items
}

export const ownedOrderInvoice = async ({
  orderId,
  userId,
}: {
  readonly orderId: Order["select"]["id"]
  readonly userId: User["select"]["id"]
}) => {
  const rows = await db
    .select({ id: order.id })
    .from(order)
    .where(and(eq(order.id, orderId), eq(order.userId, userId)))
    .limit(1)
  foundRow(rows)

  const paid = await polar.orders.get(orderId)

  if (paid.is_invoice_generated) {
    const { url } = await polar.orders.invoice(orderId)

    return { status: ORDER.INVOICE.STATUS.ISSUED, url } as const
  }

  return { status: ORDER.INVOICE.STATUS.PENDING } as const
}
