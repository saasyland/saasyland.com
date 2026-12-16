import "@tanstack/react-start/server-only"

import * as zod from "zod"

import { readPriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { requestCountry } from "~/src/modules/_core/utils/country"
import { LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"
import { tierPricesFor } from "~/src/modules/license/license.ppp"
import {
  PPP_ATTRIBUTE,
  PPP_COOKIE,
  PPP_DECLINED,
  REGIONAL_DISCOUNT_FORMAT,
  TIER_HOURS_FORMAT,
  TIER_PRICE_SLOT,
  type TierPrices,
  priceInHours,
  regionName,
  tierPriceFormat,
} from "~/src/modules/license/license.pricing"

import { readCookie } from "~/src/lib/cookie"
import { decodeJson, toScriptJson } from "~/src/lib/script-json"

type RewriterElement = Parameters<NonNullable<Parameters<HTMLRewriter["on"]>[1]["element"]>>[0]

interface SlotText {
  readonly locale: SupportedLocale
  readonly prices: TierPrices
}

type Fill = (element: RewriterElement, text: SlotText) => string | false | undefined

const productNodeSchema = zod.looseObject({
  "@type": zod.literal("Product"),
  offers: zod.looseObject({}),
  sku: zod.enum(LICENSE_TIERS),
})

const applicationOfferSchema = zod.looseObject({ sku: zod.string().optional() })

const applicationNodeSchema = zod.looseObject({
  "@type": zod.literal("SoftwareApplication"),
  offers: zod.array(applicationOfferSchema),
})

const graphSchema = zod.looseObject({ "@graph": zod.array(zod.unknown()) })

const formatNumber = (locale: SupportedLocale, value: number, options: Intl.NumberFormatOptions): string =>
  new Intl.NumberFormat(locale, options).format(value)

const amountsFor = (prices: TierPrices, tier: string | null | undefined) => Object.entries(prices.tiers).find(([key]) => key === tier)?.[1]

const tierAmounts = (element: RewriterElement, attribute: string, prices: TierPrices) => amountsFor(prices, element.getAttribute(attribute))

const FILLS: Readonly<Record<string, Fill>> = {
  [TIER_PRICE_SLOT.HOURS]: (element, { locale, prices }) => {
    const amounts = tierAmounts(element, TIER_PRICE_SLOT.HOURS, prices)

    return amounts && formatNumber(locale, priceInHours(amounts.regular), TIER_HOURS_FORMAT)
  },

  [TIER_PRICE_SLOT.PRICE]: (element, { locale, prices }) => {
    const amounts = tierAmounts(element, TIER_PRICE_SLOT.PRICE, prices)

    return amounts && formatNumber(locale, amounts.regular, tierPriceFormat(prices.currency))
  },

  [TIER_PRICE_SLOT.REGION]: (_element, { locale, prices }) => prices.region && regionName(locale, prices.region.country),

  [TIER_PRICE_SLOT.REGIONAL_DISCOUNT]: (_element, { locale, prices }) =>
    prices.region && formatNumber(locale, prices.region.discount, REGIONAL_DISCOUNT_FORMAT),

  [TIER_PRICE_SLOT.REGIONAL_PRICE]: (element, { locale, prices }) => {
    const amounts = tierAmounts(element, TIER_PRICE_SLOT.REGIONAL_PRICE, prices)

    return amounts?.regional !== undefined && formatNumber(locale, amounts.regional, tierPriceFormat(prices.currency))
  },

  [TIER_PRICE_SLOT.REGIONAL_TEXT]: (element, { prices }) => prices.region && (element.getAttribute(TIER_PRICE_SLOT.REGIONAL_TEXT) ?? ""),
}

const withOffers = (json: string, prices: TierPrices | undefined): string => {
  const [decoded] = decodeJson(json)
  const graph = graphSchema.safeParse(decoded).data

  if (prices === undefined || graph === undefined) {
    return json
  }

  const priced = <Offer extends object>(offer: Offer, tier: LicenseTier | undefined): Offer => {
    const amounts = amountsFor(prices, tier)

    return (amounts && { ...offer, price: amounts.regular, priceCurrency: prices.currency }) ?? offer
  }

  const nodes = graph["@graph"].map((node) => {
    const application = applicationNodeSchema.safeParse(node).data

    if (application !== undefined) {
      return {
        ...application,
        offers: application.offers.map((offer) =>
          priced(
            offer,
            LICENSE_TIERS.find((tier) => tier === offer.sku),
          ),
        ),
      }
    }

    const product = productNodeSchema.safeParse(node).data

    return (product && { ...product, offers: priced(product.offers, product.sku) }) ?? node
  })

  return toScriptJson({ ...graph, "@graph": nodes })
}

export const rewriteTierPrices = (page: Response, { locale, request }: { locale: SupportedLocale; request: Request }): Response => {
  const country = requestCountry(request.headers)
  const loading = readPriceSnapshot().then((snapshot) => snapshot && tierPricesFor(snapshot, country))
  const declined = readCookie({ header: request.headers.get("Cookie"), name: PPP_COOKIE }) === PPP_DECLINED
  let offers = ""

  const rewriter = new HTMLRewriter()
    .on("body", {
      element: async (body) => {
        const prices = await loading

        if (prices !== undefined) {
          body.setAttribute(TIER_PRICE_SLOT.STAMP, JSON.stringify(prices))
        }

        if (prices?.region !== undefined) {
          body.setAttribute(PPP_ATTRIBUTE, "")
        }
      },
    })
    .on(".ppp-offer input", {
      element: (input) => {
        if (declined) {
          input.removeAttribute("checked")
        }
      },
    })
    .on(`script[${TIER_PRICE_SLOT.OFFERS}]`, {
      text: async (chunk) => {
        offers += chunk.text

        if (!chunk.lastInTextNode) {
          chunk.remove()

          return
        }

        chunk.replace(withOffers(offers, await loading), { html: true })
        offers = ""
      },
    })

  for (const [attribute, fill] of Object.entries(FILLS)) {
    rewriter.on(`[${attribute}]`, {
      element: async (element) => {
        const prices = await loading
        const text = prices && fill(element, { locale, prices })

        if (typeof text === "string") {
          element.setInnerContent(text)
        }
      },
    })
  }

  return rewriter.transform(page)
}
