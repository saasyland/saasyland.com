import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import type * as zod from "zod"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { regionalDiscountFor } from "~/src/integrations/polar/polar.price-snapshot"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"

export const POLAR_PRODUCT_IDS = {
  [LICENSE.TIER.AGENCY]: env.POLAR_PRODUCT_ID_AGENCY,
  [LICENSE.TIER.COMPLETE]: env.POLAR_PRODUCT_ID_COMPLETE,
  [LICENSE.TIER.CORE]: env.POLAR_PRODUCT_ID_CORE,
} as const satisfies Record<License["select"]["tier"], string>

export const licenseTierForProduct = (productId: string | null): License["select"]["tier"] | undefined =>
  LICENSE.TIERS.find((tier) => POLAR_PRODUCT_IDS[tier] === productId)

export const upgradeOrigin = (metadata: models.Order["metadata"]): License["upgradeOrigin"] | undefined =>
  licenseZodSchemas.upgradeOrigin.safeParse(metadata).data

export const orderUpgrade = ({
  metadata,
  product_id: productId,
}: Pick<models.Order, "metadata" | "product_id">): License["upgrade"] | undefined => {
  const origin = upgradeOrigin(metadata)
  const tier = licenseTierForProduct(productId)

  return origin && tier && { origin, tier }
}

export const withdrawalConsentAt = (order: { readonly created_at: string; readonly custom_field_data?: unknown }): Date | undefined =>
  licenseZodSchemas.withdrawalConsent.safeParse(order).data

export const licenseGrant = (grant: {
  readonly order_id: string | null
  readonly properties: unknown
}): zod.output<typeof licenseZodSchemas.licenseGrant> | undefined => licenseZodSchemas.licenseGrant.safeParse(grant).data

export const localizedTierName = async ({
  locale,
  tier,
}: {
  readonly locale: I18n["locale"]
  readonly tier: License["select"]["tier"]
}): Promise<string> => {
  const t = await loadTranslator({ locale, namespace: NAMESPACES.COMPONENTS.CUSTOM.PRICING })

  return t(`tiers.${tier}.name`)
}

export const regionalAmount = ({ basisPoints, regular }: { readonly basisPoints: number; readonly regular: number }): number =>
  Math.floor((regular * (POLAR.BASIS_POINTS.PER_WHOLE - basisPoints)) / POLAR.BASIS_POINTS.PER_WHOLE)

interface Buyer {
  readonly country: string | undefined
  readonly regional: boolean
  readonly snapshot: Polar["priceSnapshot"]
}

const productAmount = ({
  country = "",
  product,
  regional,
  snapshot,
}: Buyer & { readonly product: Polar["priceSnapshot"]["products"][number] }) => {
  const regular = fromMinorUnits({ currency: product.currency, minorUnits: product.amount })
  const discount = regionalDiscountFor({ country, productId: product.id, snapshot })

  if (regional && discount) {
    return {
      currency: product.currency,
      offer: {
        country,
        discount: discount.basisPoints / POLAR.BASIS_POINTS.PER_WHOLE,
        price: regionalAmount({ basisPoints: discount.basisPoints, regular }),
      },
      regular,
    }
  }

  return { currency: product.currency, regular }
}

export const tierAmount = ({ tier, ...buyer }: Buyer & { readonly tier: License["select"]["tier"] }) => {
  const product = buyer.snapshot.products.find(({ id }) => id === POLAR_PRODUCT_IDS[tier])

  return product && productAmount({ ...buyer, product })
}

export const tierPricesFor = ({
  country,
  snapshot,
}: {
  readonly country: string | undefined
  readonly snapshot: Polar["priceSnapshot"]
}): License["tierPrices"] | undefined => {
  const amounts = LICENSE.TIERS.flatMap((tier) => {
    const amount = tierAmount({ country, regional: true, snapshot, tier })

    return amount ? [{ ...amount, tier }] : []
  })
  const [first] = amounts
  const [offer] = amounts.flatMap((amount) => (amount.offer ? [amount.offer] : []))

  return (
    first && {
      currency: first.currency,
      ...(offer && { region: { country: offer.country, discount: offer.discount } }),
      tiers: Object.fromEntries(
        amounts.map((amount) => [amount.tier, { ...(amount.offer && { regional: amount.offer.price }), regular: amount.regular }]),
      ),
    }
  )
}
