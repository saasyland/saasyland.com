import { Children, type ComponentType, type JSX, type ReactNode, useId } from "react"

import { Link, useHydrated } from "@tanstack/react-router"
import { BadgeCheck, Check, CircleDashed, FlaskConical, Receipt, RotateCcw } from "lucide-react"
import { CheckboxButton, CheckboxField } from "react-aria-components"
import { useFormatter, useLocale, useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import {
  ORGANIZATION_ID,
  SCHEMA_APPLICATION_CATEGORY,
  SCHEMA_AVAILABILITY,
  SCHEMA_CONTEXT,
  SCHEMA_ITEM_CONDITION,
  SCHEMA_RETURN_POLICY,
  SOCIAL_IMAGE,
} from "~/src/modules/_core/constants/seo"
import { LICENSE_ACTIVATION_LIMITS, LICENSE_TIER, LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"
import { PPP_COOKIE, PPP_DECLINED, REGIONAL_DISCOUNT_FORMAT, TIER_PRICE_SLOT, regionName } from "~/src/modules/license/license.pricing"

import { useTierPriceText, useTierPrices } from "~/src/hooks/use-tier-prices"

import { CLI_GENERATION_VALUES } from "~/src/data/cli"
import { FEATURED_TIER, PRICING_TRUST_ITEMS, TIER_SUPPORT_VALUES } from "~/src/data/license"
import { COURSE_PLATFORM_VALUES } from "~/src/data/marketing"
import { FEATURE_STATUS, type FeatureStatus, MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { REFUND_TERMS } from "~/src/data/refunds"

import { cn } from "~/src/lib/cn"
import { readCookie, serializeCookie } from "~/src/lib/cookie"
import { absoluteUrl, localizedUrl } from "~/src/lib/seo"
import { tierFeatureStatuses, tierFeaturesWith } from "~/src/lib/tier-features"

import { HighlightContent } from "~/src/presentation/components/custom/highlight/highlight-content"
import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"
import { TierPrice } from "~/src/presentation/components/custom/tier-price"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const TIER_FEATURE_VALUES = {
  coverageThreshold: REPOSITORY_FACTS.coverageThreshold,
  publishedCourses: REPOSITORY_FACTS.publishedCourses,
  ...COURSE_PLATFORM_VALUES,
  ...TIER_SUPPORT_VALUES,
}

const FEATURE_TAGS = { ...TIER_FEATURE_VALUES, code: (chunks: ReactNode) => <code className="font-mono text-foreground">{chunks}</code> }

const RegionName = (): JSX.Element => {
  const locale = useLocale()
  const region = useTierPrices()?.region

  return (
    <span {...{ [TIER_PRICE_SLOT.REGION]: "" }} suppressHydrationWarning>
      {region === undefined ? "" : regionName({ country: region.country, locale })}
    </span>
  )
}

const RegionalDiscount = (): JSX.Element => {
  const format = useFormatter()
  const region = useTierPrices()?.region

  return (
    <span {...{ [TIER_PRICE_SLOT.REGIONAL_DISCOUNT]: "" }} suppressHydrationWarning>
      {region === undefined ? "" : format.number(region.discount, REGIONAL_DISCOUNT_FORMAT)}
    </span>
  )
}

const REGIONAL_TAGS = { percent: () => <RegionalDiscount />, region: () => <RegionName /> }

export type TierAction = ComponentType<Readonly<{ featured: boolean; tier: LicenseTier }>>

const RegionalText = ({ className, text }: Readonly<{ className?: string; text: string }>): JSX.Element => {
  const region = useTierPrices()?.region

  return (
    <span className={className} {...{ [TIER_PRICE_SLOT.REGIONAL_TEXT]: text }} suppressHydrationWarning>
      {region === undefined ? "" : text}
    </span>
  )
}

const RegionalCopy = ({ children }: Readonly<{ children: ReactNode }>): JSX.Element => (
  <>{Children.map(children, (chunk) => (typeof chunk === "string" ? <RegionalText text={chunk} /> : chunk))}</>
)

export const Price = ({ tier }: Readonly<{ tier: LicenseTier }>): JSX.Element => {
  const priceText = useTierPriceText()
  const regional = useTierPrices()?.tiers[tier]?.regional

  return (
    <>
      <span className="pv-regular">
        <TierPrice tier={tier} />
      </span>
      <span className="pv-regional" {...{ [TIER_PRICE_SLOT.REGIONAL_PRICE]: tier }} suppressHydrationWarning>
        {priceText(regional)}
      </span>
    </>
  )
}

export const RegionalLabel = (): JSX.Element => {
  const t = useTranslations("components.custom.pricing")

  return <RegionalText className="pv-regional basis-full text-label text-ring uppercase" text={t("regional.label")} />
}

export const PRICE_TAGS = { price: () => <Price tier={LICENSE_TIER.CORE} /> }

const storeRegionalChoice = (isSelected: boolean): void => {
  document.cookie = serializeCookie({
    name: PPP_COOKIE,
    options: { secure: globalThis.location.protocol === "https:" },
    value: isSelected ? "" : PPP_DECLINED,
  })
}

const FEATURE_ICONS = { [FEATURE_STATUS.ARRIVING]: CircleDashed, [FEATURE_STATUS.AVAILABLE]: Check } as const

const TierFeature = ({ children, status }: Readonly<{ children: ReactNode; status: FeatureStatus }>): JSX.Element => {
  const Icon = FEATURE_ICONS[status]

  return (
    <li className="flex items-start gap-3">
      <Icon
        aria-hidden
        className={cn("mt-0.5 size-3.5 shrink-0", {
          "text-muted-foreground/70": status === FEATURE_STATUS.ARRIVING,
          "text-ring": status === FEATURE_STATUS.AVAILABLE,
        })}
        strokeWidth={2.25}
      />
      <span className="text-body-sm text-pretty text-muted-foreground">{children}</span>
    </li>
  )
}

const TierFeatures = ({ tier }: Readonly<{ tier: LicenseTier }>): JSX.Element => {
  const t = useTranslations("components.custom.pricing")
  const id = useId()

  return (
    <div className="mt-7 space-y-6 border-t border-border pt-7">
      {tierFeatureStatuses(tier).map((status) => (
        <div key={status}>
          <p className="text-label text-muted-foreground uppercase" id={`${id}-${status}`}>
            {t(`status.${status}`)}
          </p>
          <ul aria-labelledby={`${id}-${status}`} className="mt-3 space-y-3">
            {tierFeaturesWith({ status, tier }).map((feature) => (
              <TierFeature key={feature.id} status={status}>
                {t.rich(`tiers.${tier}.features.${feature.id}`, FEATURE_TAGS)}
              </TierFeature>
            ))}
            {status === FEATURE_STATUS.AVAILABLE && (
              <TierFeature status={status}>{t("machines", { limit: LICENSE_ACTIVATION_LIMITS[tier] })}</TierFeature>
            )}
          </ul>
        </div>
      ))}
    </div>
  )
}

const TierColumn = ({ Action, tier }: Readonly<{ Action: TierAction; tier: LicenseTier }>): JSX.Element => {
  const t = useTranslations("components.custom.pricing")
  const isFeatured = tier === FEATURED_TIER

  return (
    <HighlightItem
      className={cn(
        "border-border not-last:border-b @2xl:row-span-7 @2xl:grid @2xl:grid-rows-subgrid @2xl:not-last:border-r @2xl:not-last:border-b-0",
        {
          "bg-background": !isFeatured,
          "bg-card": isFeatured,
        },
      )}
      id={tier}
    >
      <HighlightContent className="flex h-full flex-col @2xl:row-span-7 @2xl:grid @2xl:grid-rows-subgrid">
        <div
          className={cn("h-10 items-center border-b border-border px-7 @2xl:flex @2xl:px-8", {
            "flex border-t-2 border-t-ring": isFeatured,
            hidden: !isFeatured,
          })}
        >
          {isFeatured && <span className="text-label text-ring uppercase">{t("recommended")}</span>}
        </div>

        <div className="flex flex-1 flex-col p-7 @2xl:row-span-6 @2xl:grid @2xl:grid-rows-subgrid @2xl:p-8">
          <h3 className="text-title text-foreground">{t(`tiers.${tier}.name`)}</h3>
          <p className="mt-1.5 text-body-sm text-pretty text-muted-foreground">{t(`tiers.${tier}.whoFor`)}</p>

          <p className="mt-7 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-price text-foreground tabular-nums">
              <Price tier={tier} />
            </span>{" "}
            <span className="text-spec text-muted-foreground">{t(`tiers.${tier}.period`)}</span> <RegionalLabel />
          </p>
          <p className="mt-3 text-body-sm text-pretty text-muted-foreground">{t(`tiers.${tier}.tagline`, CLI_GENERATION_VALUES)}</p>

          <div className="mt-7 @2xl:order-last @2xl:mt-auto @2xl:pt-12">
            <Action featured={isFeatured} tier={tier} />
          </div>

          <TierFeatures tier={tier} />
        </div>
      </HighlightContent>
    </HighlightItem>
  )
}

const RegionalPricing = ({ className }: Readonly<{ className: string }>): JSX.Element => {
  const t = useTranslations("components.custom.pricing")
  const declined = useHydrated() && readCookie({ header: document.cookie, name: PPP_COOKIE }) === PPP_DECLINED

  return (
    <CheckboxField
      className={cn("ppp-offer pointer-events-none sticky z-20 mb-4 justify-end", className)}
      defaultSelected={!declined}
      key={String(declined)}
      onChange={storeRegionalChoice}
    >
      <CheckboxButton className="group pointer-events-auto flex w-full cursor-pointer items-start gap-3 rounded-lg border border-ring/35 bg-[color-mix(in_oklab,var(--ring)_8%,var(--background))] px-4 py-3 shadow-lg shadow-background/60 sm:w-fit">
        <span className="relative mt-0.75 flex size-4 shrink-0 rounded-sm border border-input bg-background transition-colors group-has-checked:border-primary group-has-checked:bg-primary group-data-focus-visible:outline-2 group-data-focus-visible:outline-offset-2 group-data-focus-visible:outline-ring">
          <Check
            aria-hidden
            className="pointer-events-none absolute inset-0 m-auto size-3.5 text-primary-foreground opacity-0 group-has-checked:opacity-100"
            strokeWidth={3}
          />
        </span>
        <span className="text-body-sm text-pretty text-foreground">
          <RegionalCopy>{t.rich("regional.offer", REGIONAL_TAGS)}</RegionalCopy>
        </span>
      </CheckboxButton>
    </CheckboxField>
  )
}

const TRUST_TAGS = {
  days: REFUND_TERMS.WITHDRAWAL_DAYS,

  refunds: (chunks: ReactNode) => (
    <Link
      className="underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      to={ROUTES.REFUNDS}
    >
      {chunks}
    </Link>
  ),
}

const TRUST_ICONS = { beta: FlaskConical, merchant: BadgeCheck, refund: RotateCcw, tax: Receipt } as const

const PricingTrust = (): JSX.Element => {
  const t = useTranslations("components.custom.pricing.trust")

  return (
    <ul className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {PRICING_TRUST_ITEMS.map((id) => {
        const Icon = TRUST_ICONS[id]

        return (
          <li className="flex items-start gap-3" key={id}>
            <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-ring" strokeWidth={1.75} />
            <span className="text-body-sm text-pretty text-muted-foreground">{t.rich(id, TRUST_TAGS)}</span>
          </li>
        )
      })}
    </ul>
  )
}

export const PricingTiers = ({ Action, offerClassName }: Readonly<{ Action: TierAction; offerClassName: string }>): JSX.Element => (
  <>
    <div className="@container">
      <RegionalPricing className={offerClassName} />
      <HighlightGroup className="grid overflow-hidden rounded-lg border border-border @2xl:grid-cols-3" name="pricing-highlight">
        {LICENSE_TIERS.map((tier) => (
          <TierColumn Action={Action} key={tier} tier={tier} />
        ))}
      </HighlightGroup>
    </div>

    <PricingTrust />
  </>
)

export const TierStructuredData = (): JSX.Element => {
  const t = useTranslations("components.custom.pricing")
  const locale = getCurrentLocale()
  const prices = useTierPrices()
  const currency = prices?.currency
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
    const regular = prices?.tiers[tier]?.regular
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
        ...(prices !== undefined && regular !== undefined && { price: regular, priceCurrency: prices.currency }),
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
        priceCurrency: amounts && currency,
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
