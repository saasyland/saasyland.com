import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { upgradePrice } from "~/src/modules/license/license.checkout"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { canUpgrade } from "~/src/modules/license/license.utils"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

export const getUpgradePrice = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .validator((input: License["getUpgradePrice"]) => licenseZodSchemas.getUpgradePrice.parse(input))
  .handler(async ({ context, data: { tier } }) => {
    const license = await getLicense(context.auth.user.id)

    if (!canUpgrade(license, tier)) {
      return { outcome: READ_OUTCOME.NONE } as const
    }

    const priced = await attemptAsync(() => upgradePrice({ license, tier }))

    if (priced.ok) {
      const amount = fromMinorUnits({ currency: DEFAULT_CURRENCY.CODE, minorUnits: priced.value.amount })
      const credit = fromMinorUnits({ currency: DEFAULT_CURRENCY.CODE, minorUnits: priced.value.credit })
      const price = fromMinorUnits({ currency: DEFAULT_CURRENCY.CODE, minorUnits: priced.value.price })
      const upgrade = { amount, credit, fromTier: license.tier, price }

      return { outcome: READ_OUTCOME.READY, upgrade } as const
    }

    logger.error({ details: { tier }, error: priced.error, event: LOG_EVENT.LICENSE.UPGRADE_PRICE })

    return { outcome: READ_OUTCOME.UNAVAILABLE } as const
  })

export const upgradePriceQuery = ({ tier }: License["getUpgradePrice"]) =>
  queryOptions({ queryFn: () => getUpgradePrice({ data: { tier } }), queryKey: [...LICENSE.QUERY_KEYS.UPGRADE_PRICE, tier] })
