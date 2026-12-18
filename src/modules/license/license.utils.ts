import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { createTranslator } from "use-intl"
import * as zod from "zod"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { LICENSE_CHECKOUT_FIELD, LICENSE_TIER, LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"
import { type UpgradeOrigin, upgradeOriginSchema } from "~/src/modules/license/license.upgrades"

import type pricingMessages from "~/messages/en-US/components.custom.pricing.json"

export { currencyCodeField as orderCurrencySchema } from "~/src/modules/_core/utils/zod-fields"
export { polarOrderUrl } from "~/src/modules/order/order.utils"

export const POLAR_PRODUCT_IDS = {
  [LICENSE_TIER.AGENCY]: env.POLAR_PRODUCT_ID_AGENCY,
  [LICENSE_TIER.COMPLETE]: env.POLAR_PRODUCT_ID_COMPLETE,
  [LICENSE_TIER.CORE]: env.POLAR_PRODUCT_ID_CORE,
} as const satisfies Record<LicenseTier, string>

export const licenseTierForProduct = (productId: string | null): LicenseTier | undefined =>
  LICENSE_TIERS.find((tier) => POLAR_PRODUCT_IDS[tier] === productId)

export const isLicenseProduct = (productId: string | null): boolean => LICENSE_TIERS.some((tier) => POLAR_PRODUCT_IDS[tier] === productId)

export interface LicenseUpgrade {
  readonly origin: UpgradeOrigin
  readonly tier: LicenseTier
}

export const orderUpgradeSchema = zod
  .object({
    metadata: upgradeOriginSchema,
    product_id: zod.string().nullable().transform(licenseTierForProduct).pipe(zod.enum(LICENSE_TIERS)),
  })
  .transform(({ metadata, product_id: tier }): LicenseUpgrade => ({ origin: metadata, tier }))

const withdrawalConsentSchema = zod
  .object({
    created_at: zod.string(),
    custom_field_data: zod.object({ [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: zod.literal(true) }),
  })
  .transform(({ created_at: createdAt }) => new Date(createdAt))

const licenseKeyGrantSchema = zod.object({ license_key_id: zod.string() })

export const withdrawalConsentAt = (order: { readonly created_at: string; readonly custom_field_data?: unknown }): Date | undefined =>
  withdrawalConsentSchema.safeParse(order).data

export const grantedLicenseKeyId = ({ properties }: { readonly properties: unknown }): string | undefined =>
  licenseKeyGrantSchema.safeParse(properties).data?.license_key_id

export const localizedTierName = async ({
  locale,
  tier,
}: {
  readonly locale: SupportedLocale
  readonly tier: LicenseTier
}): Promise<string> => {
  const messages = await loadNamespace<typeof pricingMessages>({ locale, namespace: "components.custom.pricing" })

  return createTranslator({ locale, messages })(`tiers.${tier}.name`)
}
