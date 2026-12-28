import { LICENSE } from "~/src/modules/license/license.constants"

import { Price } from "~/src/presentation/components/custom/pricing/price"

export const PRICE_TAGS = { price: () => <Price tier={LICENSE.TIER.CORE} /> }
