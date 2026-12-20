import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import {
  ORGANIZATION_ID,
  SCHEMA_APPLICATION_CATEGORY,
  SCHEMA_AVAILABILITY,
  SCHEMA_CONTEXT,
  SCHEMA_ITEM_CONDITION,
  SCHEMA_RETURN_POLICY,
  SOCIAL_IMAGE,
} from "~/src/modules/_core/constants/seo"
import { LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { TIER_PRICE_SLOT } from "~/src/modules/license/license.pricing"

import { useTierPrices } from "~/src/hooks/use-tier-prices"

import { CLI_GENERATION_VALUES } from "~/src/data/cli"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { REFUND_TERMS } from "~/src/data/refunds"

import { absoluteUrl, localizedUrl } from "~/src/lib/seo"

import { StructuredData } from "~/src/presentation/components/custom/structured-data"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const TierStructuredData = (): JSX.Element => {
  const t = useTranslations("components.custom.pricing")
  const locale = getCurrentLocale()
  const prices = useTierPrices()
  const home = localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.HOME })
  const returnPolicy = `${home}#return-policy`
  const organization = {
    "@id": ORGANIZATION_ID,
    "@type": "Organization",
    hasMerchantReturnPolicy: {
      "@id": returnPolicy,
      "@type": "MerchantReturnPolicy",
      itemCondition: SCHEMA_ITEM_CONDITION.NEW,
      merchantReturnDays: REFUND_TERMS.WITHDRAWAL_DAYS,
      merchantReturnLink: localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.REFUNDS }),
      refundType: SCHEMA_RETURN_POLICY.FULL_REFUND,
      returnFees: SCHEMA_RETURN_POLICY.FREE_RETURN,
      returnPolicyCategory: SCHEMA_RETURN_POLICY.FINITE_RETURN_WINDOW,
    },
    name: APP_NAME,
    url: APP_URL,
  }

  const products = LICENSE_TIERS.map((tier) => {
    const amounts = prices?.tiers[tier]
    const tierName = t(`tiers.${tier}.name`)

    return {
      "@id": `${home}#${tier}`,
      "@type": "Product",
      brand: { "@type": "Brand", name: APP_NAME },
      description: t(`tiers.${tier}.tagline`, CLI_GENERATION_VALUES),
      image: absoluteUrl({ baseUrl: APP_URL, path: SOCIAL_IMAGE.SITE_PATH }),
      name: `${APP_NAME} ${tierName}`,
      offers: {
        "@type": "Offer",
        availability: SCHEMA_AVAILABILITY.IN_STOCK,
        hasMerchantReturnPolicy: { "@id": returnPolicy },
        itemCondition: SCHEMA_ITEM_CONDITION.NEW,
        price: amounts?.regular,
        priceCurrency: amounts && prices.currency,
        seller: { "@id": ORGANIZATION_ID },
        url: `${home}#${MARKETING_SECTION_IDS.PRICING}`,
      },
      sku: tier,
    }
  })

  const application = {
    "@id": `${home}#application`,
    "@type": "SoftwareApplication",
    applicationCategory: SCHEMA_APPLICATION_CATEGORY.DEVELOPER,
    image: absoluteUrl({ baseUrl: APP_URL, path: SOCIAL_IMAGE.SITE_PATH }),
    name: APP_NAME,
    offers: LICENSE_TIERS.map((tier) => {
      const amounts = prices?.tiers[tier]

      return {
        "@type": "Offer",
        hasMerchantReturnPolicy: { "@id": returnPolicy },
        name: t(`tiers.${tier}.name`),
        price: amounts?.regular,
        priceCurrency: amounts && prices.currency,
        sku: tier,
        url: `${home}#${MARKETING_SECTION_IDS.PRICING}`,
      }
    }),
    publisher: { "@id": ORGANIZATION_ID },
    url: home,
  }

  return (
    <StructuredData
      data={{ "@context": SCHEMA_CONTEXT, "@graph": [organization, ...products, application] }}
      suppressHydrationWarning
      {...{ [TIER_PRICE_SLOT.OFFERS]: "" }}
    />
  )
}
