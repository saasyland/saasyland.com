import "@tanstack/react-start/server-only"

import { createTranslator } from "use-intl"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.products"

import type pricingMessages from "~/messages/en-US/components.custom.pricing.json"

export { currencyCodeField as orderCurrencySchema } from "~/src/modules/_core/utils/zod-fields"
export { polarOrderUrl } from "~/src/modules/order/order.utils"
export { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.products"

export const licenseTierForProduct = (productId: string | null): LicenseTier | undefined =>
  LICENSE_TIERS.find((tier) => POLAR_PRODUCT_IDS[tier] === productId)

export const localizedTierName = async (locale: SupportedLocale, tier: LicenseTier): Promise<string> => {
  const messages = await loadNamespace<typeof pricingMessages>({ locale, namespace: "components.custom.pricing" })

  return createTranslator({ locale, messages })(`tiers.${tier}.name`)
}
