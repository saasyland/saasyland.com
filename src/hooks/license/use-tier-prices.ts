import { LICENSE } from "~/src/modules/license/license.constants"
import { parseTierPrices } from "~/src/modules/license/license.pricing"
import type { License } from "~/src/modules/license/license.types"

import { useBodyStamp } from "~/src/hooks/browser/use-body-stamp"

export const useTierPrices = (): License["tierPrices"] | undefined => parseTierPrices(useBodyStamp(LICENSE.TIER_PRICE_SLOT.STAMP))
