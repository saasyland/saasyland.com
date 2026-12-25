import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { POLAR_FIXED_PRICE, POLAR_PRICE_CURRENCY } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { AppError } from "~/src/modules/_core/utils/errors"
import { buyerTierPrice } from "~/src/modules/license/license.buyer"
import { LICENSE_MUTATION_KEYS, LICENSE_STATUS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { upgradePrice } from "~/src/modules/license/license.upgrade-price"
import { canUpgrade, upgradeMetadata } from "~/src/modules/license/license.upgrades"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { type CheckoutTerms, createCheckout } from "~/src/modules/order/order.checkout"
import { CHECKOUT_RATE_LIMIT, CHECKOUT_RATE_LIMIT_KIND } from "~/src/modules/order/order.constants"

import { TIER_PRICES } from "~/src/data/license"

import { ROUTES } from "~/src/routes"

interface TierPrice {
  readonly amount: number
  readonly discountable: boolean
  readonly metadata: Record<string, string>
}

const adHocPrices = ({
  amount,
  productId,
}: {
  readonly amount: number
  readonly productId: string
}): Pick<models.CheckoutCreate, "prices"> => ({
  prices: { [productId]: [{ amount_type: POLAR_FIXED_PRICE, price_amount: amount, price_currency: POLAR_PRICE_CURRENCY }] },
})

const fullPrice = (tier: License["startCheckout"]["tier"]): number =>
  toMinorUnits({ amount: TIER_PRICES[tier], currency: DEFAULT_CURRENCY_CODE })

const tierPrice = async ({
  current,
  tier,
}: {
  readonly current: License["select"] | undefined
  readonly tier: License["startCheckout"]["tier"]
}): Promise<TierPrice> => {
  if (canUpgrade(current, tier)) {
    const upgrade = await upgradePrice({ license: current, tier })

    return { amount: upgrade.amount, discountable: false, metadata: upgradeMetadata({ order: upgrade.fromOrder, tier: upgrade.fromTier }) }
  }

  const amount = toMinorUnits({ amount: buyerTierPrice(tier), currency: DEFAULT_CURRENCY_CODE })

  return { amount, discountable: amount === fullPrice(tier), metadata: {} }
}

const checkoutTerms = ({
  tier,
  tierPrice: { amount, discountable, metadata },
}: {
  readonly tier: License["startCheckout"]["tier"]
  readonly tierPrice: TierPrice
}): CheckoutTerms => ({
  allow_discount_codes: discountable,
  metadata,
  ...(amount !== fullPrice(tier) && adHocPrices({ amount, productId: POLAR_PRODUCT_IDS[tier] })),
})

export const startCheckout = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...CHECKOUT_RATE_LIMIT, kind: CHECKOUT_RATE_LIMIT_KIND }), authorized()])
  .validator((input: License["startCheckout"]) => licenseZodSchemas.startCheckout.parse(input))
  .handler(async ({ context, data: { locale, redirect, returnPath, tier } }) => {
    const current = await getLicense(context.auth.user.id)

    if (current?.status === LICENSE_STATUS.ACTIVE && !canUpgrade(current, tier)) {
      throw new AppError(ERROR_CODES.LICENSE_ACTIVE)
    }

    const purchase = new URLSearchParams({ ...(redirect !== undefined && { redirect }), tier })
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
  mutationKey: LICENSE_MUTATION_KEYS.START_CHECKOUT,
})
