import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"

import { fromMinorUnits } from "~/src/modules/_core/constants/currency"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { LICENSE_QUERY_KEYS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { upgradePrice } from "~/src/modules/license/license.upgrade-price"
import { canUpgrade } from "~/src/modules/license/license.upgrades"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

export const getUpgradePrice = createServerFn({ method: "GET" })
  .middleware([authorized()])
  .validator((input: License["getUpgradePrice"]) => licenseZodSchemas.getUpgradePrice.parse(input))
  .handler(async ({ context, data: { tier } }) => {
    const license = await getLicense(context.auth.user.id)

    if (!canUpgrade(license, tier)) {
      return { upgrade: undefined }
    }

    try {
      const upgrade = await upgradePrice(license, tier, context.requestHeaders)

      return {
        upgrade: {
          amount: fromMinorUnits(upgrade.amount, DEFAULT_CURRENCY_CODE),
          credit: fromMinorUnits(upgrade.credit, DEFAULT_CURRENCY_CODE),
          fromTier: upgrade.fromTier,
          price: fromMinorUnits(upgrade.price, DEFAULT_CURRENCY_CODE),
        },
      }
    } catch (error) {
      console.error(`[license] the price of an upgrade to ${tier} could not be worked out`, error)
      return { unavailable: true, upgrade: undefined }
    }
  })

export const upgradePriceQuery = (input: License["getUpgradePrice"]) =>
  queryOptions({
    queryFn: ({ signal }) => getUpgradePrice({ data: input, signal }),
    queryKey: [...LICENSE_QUERY_KEYS.UPGRADE_PRICE, input.tier],
  })
