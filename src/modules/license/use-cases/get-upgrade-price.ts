import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_QUERY_KEYS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { upgradePrice } from "~/src/modules/license/license.upgrade-price"
import { canUpgrade } from "~/src/modules/license/license.upgrades"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

export const getUpgradePrice = createServerFn({ method: "GET" })
  .middleware([authorized()])
  .validator((input: License["getUpgradePrice"]) => licenseZodSchemas.getUpgradePrice.parse(input))
  .handler(async ({ context, data: { tier } }) => {
    const license = await getLicense(context.auth.user.id)

    if (!canUpgrade(license, tier)) {
      return { outcome: READ_OUTCOME.NONE } as const
    }

    const priced = await attemptAsync(() => upgradePrice({ license, tier }))

    if (priced.ok) {
      const { amount, credit, fromTier, price } = priced.value

      return {
        outcome: READ_OUTCOME.READY,
        upgrade: {
          amount: fromMinorUnits({ currency: DEFAULT_CURRENCY_CODE, minorUnits: amount }),
          credit: fromMinorUnits({ currency: DEFAULT_CURRENCY_CODE, minorUnits: credit }),
          fromTier,
          price: fromMinorUnits({ currency: DEFAULT_CURRENCY_CODE, minorUnits: price }),
        },
      } as const
    }

    logger.error({ details: { tier }, error: priced.error, event: LOG_EVENT.LICENSE.UPGRADE_PRICE })

    return { outcome: READ_OUTCOME.UNAVAILABLE } as const
  })

export const upgradePriceQuery = ({ tier }: License["getUpgradePrice"]) =>
  queryOptions({ queryFn: () => getUpgradePrice({ data: { tier } }), queryKey: [...LICENSE_QUERY_KEYS.UPGRADE_PRICE, tier] })
