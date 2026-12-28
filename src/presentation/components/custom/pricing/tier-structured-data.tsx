import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { SEO } from "~/src/modules/_core/constants/seo"
import { LICENSE } from "~/src/modules/license/license.constants"

import { useTierPrices } from "~/src/hooks/license/use-tier-prices"

import { absoluteUrl, localizedUrl } from "~/src/lib/seo/seo"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const TierStructuredData = (): JSX.Element => {
  const t = useTranslations("components.custom.pricing")
  const locale = getCurrentLocale()
  const prices = useTierPrices()
  const home = localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.HOME })
  const returnPolicy = `${home}#return-policy`
  const organization = {
    "@id": SEO.NODE_ID.ORGANIZATION,
    "@type": "Organization",
    hasMerchantReturnPolicy: {
      "@id": returnPolicy,
      "@type": "MerchantReturnPolicy",
      itemCondition: SEO.SCHEMA.ITEM_CONDITION.NEW,
      merchantReturnDays: REFUND_TERMS.WITHDRAWAL_DAYS,
      merchantReturnLink: localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.REFUNDS }),
      refundType: SEO.SCHEMA.RETURN_POLICY.FULL_REFUND,
      returnFees: SEO.SCHEMA.RETURN_POLICY.FREE_RETURN,
      returnPolicyCategory: SEO.SCHEMA.RETURN_POLICY.FINITE_RETURN_WINDOW,
    },
    name: APP_NAME,
    url: APP_URL,
  }

  const products = LICENSE.TIERS.map((tier) => {
    const amounts = prices?.tiers[tier]
    const tierName = t(`tiers.${tier}.name`)

    return {
      "@id": `${home}#${tier}`,
      "@type": "Product",
      brand: { "@type": "Brand", name: APP_NAME },
      description: t(`tiers.${tier}.tagline`, CLI.GENERATION_VALUES),
      image: absoluteUrl({ baseUrl: APP_URL, path: SEO.SOCIAL_IMAGE.SITE_PATH }),
      name: `${APP_NAME} ${tierName}`,
      offers: {
        "@type": "Offer",
        availability: SEO.SCHEMA.AVAILABILITY.IN_STOCK,
        hasMerchantReturnPolicy: { "@id": returnPolicy },
        itemCondition: SEO.SCHEMA.ITEM_CONDITION.NEW,
        price: amounts?.regular,
        priceCurrency: amounts && prices.currency,
        seller: { "@id": SEO.NODE_ID.ORGANIZATION },
        url: `${home}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`,
      },
      sku: tier,
    }
  })

  const application = {
    "@id": `${home}#application`,
    "@type": "SoftwareApplication",
    applicationCategory: SEO.SCHEMA.APPLICATION_CATEGORY.DEVELOPER,
    image: absoluteUrl({ baseUrl: APP_URL, path: SEO.SOCIAL_IMAGE.SITE_PATH }),
    name: APP_NAME,
    offers: LICENSE.TIERS.map((tier) => {
      const amounts = prices?.tiers[tier]

      return {
        "@type": "Offer",
        hasMerchantReturnPolicy: { "@id": returnPolicy },
        name: t(`tiers.${tier}.name`),
        price: amounts?.regular,
        priceCurrency: amounts && prices.currency,
        sku: tier,
        url: `${home}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`,
      }
    }),
    publisher: { "@id": SEO.NODE_ID.ORGANIZATION },
    url: home,
  }

  return (
    <StructuredData
      data={{ "@context": SEO.SCHEMA.CONTEXT, "@graph": [organization, ...products, application] }}
      suppressHydrationWarning
      {...{ [LICENSE.TIER_PRICE_SLOT.OFFERS]: "" }}
    />
  )
}
