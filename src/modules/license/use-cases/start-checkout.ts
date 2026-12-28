import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { AppError } from "~/src/modules/_core/utils/errors"
import { buyerTierPrice, upgradePrice } from "~/src/modules/license/license.checkout"
import { LICENSE } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { canUpgrade, upgradeMetadata } from "~/src/modules/license/license.utils"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { createCheckout } from "~/src/modules/order/order.checkout"
import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"

import { ROUTES } from "~/src/routes"

const adHocPrices = ({
  amount,
  productId,
}: {
  readonly amount: number
  readonly productId: models.Product["id"]
}): Pick<models.CheckoutCreate, "prices"> => ({
  prices: { [productId]: [{ amount_type: POLAR.FIXED_PRICE, price_amount: amount, price_currency: POLAR.PRICE.CURRENCY }] },
})

const fullPrice = (tier: License["startCheckout"]["tier"]): number =>
  toMinorUnits({ amount: PRICING.TIER_PRICES[tier], currency: DEFAULT_CURRENCY.CODE })

const tierPrice = async ({
  current,
  tier,
}: {
  readonly current: License["select"] | undefined
  readonly tier: License["startCheckout"]["tier"]
}) => {
  if (canUpgrade(current, tier)) {
    const upgrade = await upgradePrice({ license: current, tier })

    return { amount: upgrade.amount, discountable: false, metadata: upgradeMetadata({ order: upgrade.fromOrder, tier: upgrade.fromTier }) }
  }

  const amount = toMinorUnits({ amount: buyerTierPrice(tier), currency: DEFAULT_CURRENCY.CODE })

  return { amount, discountable: amount === fullPrice(tier), metadata: {} }
}

const checkoutTerms = ({
  tier,
  tierPrice: { amount, discountable, metadata },
}: {
  readonly tier: License["startCheckout"]["tier"]
  readonly tierPrice: Awaited<ReturnType<typeof tierPrice>>
}): Order["checkoutTerms"] => ({
  allow_discount_codes: discountable,
  metadata,
  ...(amount !== fullPrice(tier) && adHocPrices({ amount, productId: POLAR_PRODUCT_IDS[tier] })),
})

export const startCheckout = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...ORDER.CHECKOUT.RATE_LIMIT, mutationKey: LICENSE.MUTATION_KEYS.START_CHECKOUT }), authorized()])
  .validator((input: License["startCheckout"]) => licenseZodSchemas.startCheckout.parse(input))
  .handler(async ({ context, data: { locale, redirect, returnPath, tier } }) => {
    const current = await getLicense(context.auth.user.id)

    if (current?.status === LICENSE.STATUS.ACTIVE && !canUpgrade(current, tier)) {
      throw new AppError(ERROR_CODES.LICENSE_ACTIVE)
    }

    const purchase = new URLSearchParams({ ...(redirect && { redirect }), tier })
    const price = await tierPrice({ current, tier })

    return createCheckout({
      checkoutRequest: {
        locale,
        productId: POLAR_PRODUCT_IDS[tier],
        returnPath,
        successPath: `${ROUTES.APP.INDEX}?${purchase.toString()}`,
      },
      terms: checkoutTerms({ tier, tierPrice: price }),
      user: context.auth.user,
    })
  })

export const startCheckoutMutation = mutationOptions({
  mutationFn: (data: License["startCheckout"]) => startCheckout({ data }),
  mutationKey: LICENSE.MUTATION_KEYS.START_CHECKOUT,
})
