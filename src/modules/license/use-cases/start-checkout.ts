import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { buyerTierAmount, upgradePrice } from "~/src/modules/license/license.checkout"
import { LICENSE } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { canUpgrade, upgradeMetadata } from "~/src/modules/license/license.utils"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { createCheckout } from "~/src/modules/order/order.checkout"
import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

import { ROUTES } from "~/src/routes"

const adHocPrices = ({
  amount,
  productId,
}: {
  readonly amount: number
  readonly productId: models.Product["id"]
}): NonNullable<Order["checkoutTerms"]["prices"]> => ({
  [productId]: [{ amount_type: POLAR.FIXED_PRICE, price_amount: amount, price_currency: POLAR.PRICE.CURRENCY }],
})

const checkoutTerms = async ({
  current,
  tier,
}: {
  readonly current: License["select"] | undefined
  readonly tier: License["startCheckout"]["tier"]
}): Promise<Order["checkoutTerms"]> => {
  const productId = POLAR_PRODUCT_IDS[tier]

  if (canUpgrade(current, tier)) {
    const { amount } = await upgradePrice({ license: current, tier })
    const prices = adHocPrices({ amount, productId })

    const metadata = upgradeMetadata({ order: current.polarOrderId, tier: current.tier })

    return { allow_discount_codes: false, metadata, prices }
  }

  const { price, regional } = await buyerTierAmount(tier)

  if (regional) {
    const prices = adHocPrices({ amount: price, productId })

    return { allow_discount_codes: false, metadata: {}, prices }
  }

  return { allow_discount_codes: true, metadata: {} }
}

export const startCheckout = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...ORDER.CHECKOUT.RATE_LIMIT, mutationKey: LICENSE.MUTATION_KEYS.START_CHECKOUT }), signedIn])
  .validator((input: License["startCheckout"]) => licenseZodSchemas.startCheckout.parse(input))
  .handler(async ({ context, data: { locale, redirect, returnPath, tier } }) => {
    const current = await getLicense(context.auth.user.id)

    if (current?.status === LICENSE.STATUS.ACTIVE && !canUpgrade(current, tier)) {
      throw new AppError(ERROR_CODES.LICENSE_ACTIVE)
    }

    const purchase = new URLSearchParams({ ...(redirect && { redirect }), tier })
    const successPath = `${ROUTES.APP.INDEX}?${purchase.toString()}`
    const checkoutRequest = { locale, productId: POLAR_PRODUCT_IDS[tier], returnPath, successPath }
    const terms = await checkoutTerms({ current, tier })

    return createCheckout({ checkoutRequest, terms, user: context.auth.user })
  })

export const startCheckoutMutation = mutationOptions({
  mutationFn: (data: License["startCheckout"]) => startCheckout({ data }),
  mutationKey: LICENSE.MUTATION_KEYS.START_CHECKOUT,
})
