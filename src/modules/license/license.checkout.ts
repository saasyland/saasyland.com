import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"
import { and, eq, inArray, notExists } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { readOrFetchPriceSnapshot } from "~/src/integrations/polar/polar.prices"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { LICENSE } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS, tierAmount } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { revokedOrder } from "~/src/modules/license/use-cases/revoke-license"
import { order } from "~/src/modules/order/order.schema"
import { polarOrderAmounts } from "~/src/modules/order/order.utils"

import { totalOf } from "~/src/lib/collections/total"
import { readCookie } from "~/src/lib/http/cookie"

export const buyerTierAmount = async (tier: License["select"]["tier"]) => {
  const { headers } = getRequest()

  const declined = readCookie({ header: headers.get("Cookie"), name: LICENSE.PPP.COOKIE }) === LICENSE.PPP.DECLINED

  const snapshot = await readOrFetchPriceSnapshot()

  const amount = tierAmount({ country: requestCountry(headers), regional: !declined, snapshot, tier })
  if (amount) {
    const { currency, offer, regular } = amount
    const price = toMinorUnits({ amount: offer?.price ?? regular, currency })
    const regional = Boolean(offer)

    return { price, regional }
  }

  throw new Error(`The Polar price snapshot holds no price for the ${tier} product (POLAR_PRODUCT_IDS.${tier}).`)
}

const paidAtPrice = ({
  discountAmount,
  netAmount,
  refundedAmount,
  refundedTaxAmount,
  subtotalAmount,
}: License["chargedAmounts"]): number => {
  const charged = subtotalAmount - discountAmount
  const includedTax = charged - netAmount
  const refunded = refundedAmount + Math.min(refundedTaxAmount, includedTax)

  return charged - refunded
}

const revoked = revokedOrder(order.id)

const licenseOrders = (polarCustomerId: License["select"]["polarCustomerId"]) => {
  const productIds = LICENSE.TIERS.map((tier) => POLAR_PRODUCT_IDS[tier])

  return db
    .select({
      currency: order.currency,
      discountAmount: order.discountAmount,
      id: order.id,
      netAmount: order.netAmount,
      refundedAmount: order.refundedAmount,
      refundedTaxAmount: order.refundedTaxAmount,
      subtotalAmount: order.subtotalAmount,
    })
    .from(order)
    .where(
      and(
        eq(order.customerId, polarCustomerId),
        inArray(order.productId, productIds),
        inArray(order.status, [POLAR.ORDER_STATUS.PAID, POLAR.ORDER_STATUS.PARTIALLY_REFUNDED]),
        notExists(revoked),
      ),
    )
}

const chargedAmounts = async (copy: Awaited<ReturnType<typeof licenseOrders>>[number]): Promise<License["chargedAmounts"]> => {
  const copied = licenseZodSchemas.chargedAmounts.safeParse(copy)
  if (copied.success) {
    return copied.data
  }

  const live = await polar.orders.get(copy.id)
  const amounts = polarOrderAmounts(live)

  return { ...amounts, discountAmount: live.discount_amount, refundedAmount: live.refunded_amount }
}

const licenseCredit = async (polarCustomerId: License["select"]["polarCustomerId"]): Promise<number> => {
  const copies = await licenseOrders(polarCustomerId)
  const amounts = await Promise.all(
    copies
      .filter(({ currency }) => fieldsZodSchemas.currencyCode.parse(currency) === DEFAULT_CURRENCY.CODE)
      .map((copy) => chargedAmounts(copy)),
  )

  return totalOf({ rows: amounts, value: paidAtPrice })
}

export const upgradePrice = async ({
  license,
  tier,
}: {
  readonly license: License["upgradable"]
  readonly tier: License["select"]["tier"]
}) => {
  const [{ price }, credit] = await Promise.all([buyerTierAmount(tier), licenseCredit(license.polarCustomerId)])
  const amount = price - credit

  if (amount >= POLAR.PRICE.MINIMUM_AMOUNT) {
    return { amount, credit, price }
  }

  return { amount: 0, credit, price }
}
