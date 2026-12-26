import "@tanstack/react-start/server-only"

import * as zod from "zod"

import type { RenderedPage } from "~/src/integrations/cloudflare-workers/workers.document-rewrites"
import { type PriceSnapshot, readPriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { requestCountry } from "~/src/modules/_core/utils/country"
import {
  LICENSE_TIERS,
  PPP_ATTRIBUTE,
  PPP_COOKIE,
  PPP_DECLINED,
  REGIONAL_DISCOUNT_FORMAT,
  TIER_HOURS_FORMAT,
  TIER_PRICE_SLOT,
} from "~/src/modules/license/license.constants"
import { tierPricesFor } from "~/src/modules/license/license.ppp"
import { type TierPrices, priceInHours, regionName, tierPriceFormat } from "~/src/modules/license/license.pricing"

import { decodeJson } from "~/src/lib/encoding/decode-json"
import { toScriptJson } from "~/src/lib/encoding/script-json"
import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"
import { readCookie } from "~/src/lib/http/cookie"

interface Slot {
  readonly element: Pick<Element, "getAttribute">
  readonly locale: SupportedLocale
  readonly prices: TierPrices
}

type Fill = (slot: Slot) => string | false | undefined

const productNodeSchema = zod.looseObject({
  "@type": zod.literal("Product"),
  offers: zod.looseObject({}),
  sku: zod.enum(LICENSE_TIERS),
})

const applicationOfferSchema = zod.looseObject({ sku: zod.string() })

const applicationNodeSchema = zod.looseObject({
  "@type": zod.literal("SoftwareApplication"),
  offers: zod.array(applicationOfferSchema),
})

const graphSchema = zod.looseObject({ "@graph": zod.array(zod.unknown()) })

const formatNumber = ({
  locale,
  options,
  value,
}: {
  readonly locale: SupportedLocale
  readonly options: Intl.NumberFormatOptions
  readonly value: number
}): string => new Intl.NumberFormat(locale, options).format(value)

const amountsFor = ({ prices, tier }: { readonly prices: TierPrices; readonly tier: string }) =>
  new Map(Object.entries(prices.tiers)).get(tier)

const tierAmounts = ({
  attribute,
  element,
  prices,
}: {
  readonly attribute: string
  readonly element: Pick<Element, "getAttribute">
  readonly prices: TierPrices
}) => amountsFor({ prices, tier: element.getAttribute(attribute) ?? "" })

const FILLS: Readonly<Record<string, Fill>> = {
  [TIER_PRICE_SLOT.HOURS]: ({ element, locale, prices }) => {
    const amounts = tierAmounts({ attribute: TIER_PRICE_SLOT.HOURS, element, prices })

    return amounts && formatNumber({ locale, options: TIER_HOURS_FORMAT, value: priceInHours(amounts.regular) })
  },

  [TIER_PRICE_SLOT.PRICE]: ({ element, locale, prices }) => {
    const amounts = tierAmounts({ attribute: TIER_PRICE_SLOT.PRICE, element, prices })

    return amounts && formatNumber({ locale, options: tierPriceFormat(prices.currency), value: amounts.regular })
  },

  [TIER_PRICE_SLOT.REGION]: ({ locale, prices }) => prices.region && regionName({ country: prices.region.country, locale }),

  [TIER_PRICE_SLOT.REGIONAL_DISCOUNT]: ({ locale, prices }) =>
    prices.region && formatNumber({ locale, options: REGIONAL_DISCOUNT_FORMAT, value: prices.region.discount }),

  [TIER_PRICE_SLOT.REGIONAL_PRICE]: ({ element, locale, prices }) => {
    const regional = tierAmounts({ attribute: TIER_PRICE_SLOT.REGIONAL_PRICE, element, prices })?.regional

    return typeof regional === "number" && formatNumber({ locale, options: tierPriceFormat(prices.currency), value: regional })
  },

  [TIER_PRICE_SLOT.REGIONAL_TEXT]: ({ element, prices }) => prices.region && (element.getAttribute(TIER_PRICE_SLOT.REGIONAL_TEXT) ?? ""),
}

const withOffers = ({ json, prices }: { readonly json: string; readonly prices: TierPrices | undefined }): string => {
  const [decoded] = decodeJson(json)
  const graph = graphSchema.safeParse(decoded).data

  if (prices && graph) {
    const priced = <Offer extends object>({ offer, tier }: { readonly offer: Offer; readonly tier: string }): Offer => {
      const amounts = amountsFor({ prices, tier })

      return (amounts && { ...offer, price: amounts.regular, priceCurrency: prices.currency }) ?? offer
    }

    const nodes = graph["@graph"].map((node) => {
      const application = applicationNodeSchema.safeParse(node).data

      if (application) {
        return {
          ...application,
          offers: application.offers.map((offer) => priced({ offer, tier: offer.sku })),
        }
      }

      const product = productNodeSchema.safeParse(node).data

      return (product && { ...product, offers: priced({ offer: product.offers, tier: product.sku }) }) ?? node
    })

    return toScriptJson({ ...graph, "@graph": nodes })
  }

  return json
}

const loadSnapshot = async (): Promise<PriceSnapshot | undefined> => {
  const snapshot = await attemptAsync(readPriceSnapshot)

  if (snapshot.ok) {
    return snapshot.value
  }

  logger.error({ error: snapshot.error, event: LOG_EVENT.POLAR.PRICE_SNAPSHOT })

  return { products: [], regionalDiscounts: [] }
}

export const rewriteTierPrices = ({ locale, page, request }: RenderedPage): Response => {
  const country = requestCountry(request.headers)
  const loading = loadSnapshot().then((snapshot) => snapshot && tierPricesFor({ country, snapshot }))
  const declined = readCookie({ header: request.headers.get("Cookie"), name: PPP_COOKIE }) === PPP_DECLINED
  let offers = ""

  const rewriter = new HTMLRewriter()
    .on("body", {
      element: async (body) => {
        const prices = await loading

        if (prices) {
          body.setAttribute(TIER_PRICE_SLOT.STAMP, JSON.stringify(prices))
        }

        if (prices?.region) {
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

        if (chunk.lastInTextNode) {
          chunk.replace(withOffers({ json: offers, prices: await loading }), { html: true })
          offers = ""

          return
        }

        chunk.remove()
      },
    })

  for (const [attribute, fill] of Object.entries(FILLS)) {
    rewriter.on(`[${attribute}]`, {
      element: async (element) => {
        const prices = await loading
        const text = prices && fill({ element, locale, prices })

        if (typeof text === "string") {
          element.setInnerContent(text)
        }
      },
    })
  }

  return rewriter.transform(page)
}
