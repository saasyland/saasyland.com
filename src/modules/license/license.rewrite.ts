import "@tanstack/react-start/server-only"

import type { Workers } from "~/src/integrations/cloudflare-workers/workers.types"
import { readPriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { formatterFor } from "~/src/integrations/use-intl/i18n.format"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { LICENSE } from "~/src/modules/license/license.constants"
import { priceInHours, regionName } from "~/src/modules/license/license.pricing"
import { tierPricesFor } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"

import { decodeJson } from "~/src/lib/encoding/decode-json"
import { toScriptJson } from "~/src/lib/encoding/script-json"
import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"
import { readCookie } from "~/src/lib/http/cookie"

const amountsFor = ({ prices, tier }: { readonly prices: License["tierPrices"]; readonly tier: string }) =>
  new Map(Object.entries(prices.tiers)).get(tier)

const tierAmounts = ({
  attribute,
  element,
  prices,
}: {
  readonly attribute: string
  readonly element: Pick<Element, "getAttribute">
  readonly prices: License["tierPrices"]
}) => amountsFor({ prices, tier: element.getAttribute(attribute) ?? "" })

const FILLS: Readonly<
  Record<
    string,
    (slot: {
      readonly element: Pick<Element, "getAttribute">
      readonly locale: I18n["locale"]
      readonly prices: License["tierPrices"]
    }) => string | false | undefined
  >
> = {
  [LICENSE.TIER_PRICE_SLOT.HOURS]: ({ element, locale, prices }) => {
    const amounts = tierAmounts({ attribute: LICENSE.TIER_PRICE_SLOT.HOURS, element, prices })

    return amounts && formatterFor(locale).number(priceInHours(amounts.regular), I18N.FORMATS.number.hours)
  },

  [LICENSE.TIER_PRICE_SLOT.PRICE]: ({ element, locale, prices }) => {
    const amounts = tierAmounts({ attribute: LICENSE.TIER_PRICE_SLOT.PRICE, element, prices })

    return amounts && formatterFor(locale).number(amounts.regular, { ...I18N.FORMATS.number.price, currency: prices.currency })
  },

  [LICENSE.TIER_PRICE_SLOT.REGION]: ({ locale, prices }) => prices.region && regionName({ country: prices.region.country, locale }),

  [LICENSE.TIER_PRICE_SLOT.REGIONAL_DISCOUNT]: ({ locale, prices }) =>
    prices.region && formatterFor(locale).number(prices.region.discount, I18N.FORMATS.number.percent),

  [LICENSE.TIER_PRICE_SLOT.REGIONAL_PRICE]: ({ element, locale, prices }) => {
    const regional = tierAmounts({ attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_PRICE, element, prices })?.regional

    return (
      typeof regional === "number" && formatterFor(locale).number(regional, { ...I18N.FORMATS.number.price, currency: prices.currency })
    )
  },

  [LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT]: ({ element, prices }) =>
    prices.region && (element.getAttribute(LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT) ?? ""),
}

const withOffers = ({ json, prices }: { readonly json: string; readonly prices: License["tierPrices"] | undefined }): string => {
  const [decoded] = decodeJson(json)
  const graph = licenseZodSchemas.structuredData.safeParse(decoded).data

  if (prices && graph) {
    const priced = <Offer extends object>({ offer, tier }: { readonly offer: Offer; readonly tier: string }): Offer => {
      const amounts = amountsFor({ prices, tier })

      return (amounts && { ...offer, price: amounts.regular, priceCurrency: prices.currency }) ?? offer
    }

    const nodes = graph["@graph"].map((node) => {
      const application = licenseZodSchemas.applicationNode.safeParse(node).data

      if (application) {
        return {
          ...application,
          offers: application.offers.map((offer) => priced({ offer, tier: offer.sku })),
        }
      }

      const product = licenseZodSchemas.productNode.safeParse(node).data

      return (product && { ...product, offers: priced({ offer: product.offers, tier: product.sku }) }) ?? node
    })

    return toScriptJson({ ...graph, "@graph": nodes })
  }

  return json
}

const loadSnapshot = async (): Promise<Polar["priceSnapshot"] | undefined> => {
  const snapshot = await attemptAsync(readPriceSnapshot)

  if (snapshot.ok) {
    return snapshot.value
  }

  logger.error({ error: snapshot.error, event: LOG_EVENT.POLAR.PRICE_SNAPSHOT })

  return { products: [], regionalDiscounts: [] }
}

const loadTierPrices = async (country: string | undefined): Promise<License["tierPrices"] | undefined> => {
  const snapshot = await loadSnapshot()

  return snapshot && tierPricesFor({ country, snapshot })
}

export const rewriteTierPrices = ({ locale, page, request }: Workers["renderedPage"]): Response => {
  const loading = loadTierPrices(requestCountry(request.headers))
  const declined = readCookie({ header: request.headers.get("Cookie"), name: LICENSE.PPP.COOKIE }) === LICENSE.PPP.DECLINED
  let offers = ""

  const rewriter = new HTMLRewriter()
    .on("body", {
      element: async (body) => {
        const prices = await loading

        if (prices) {
          body.setAttribute(LICENSE.TIER_PRICE_SLOT.STAMP, JSON.stringify(prices))
        }

        if (prices?.region) {
          body.setAttribute(LICENSE.PPP.ATTRIBUTE, "")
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
    .on(`script[${LICENSE.TIER_PRICE_SLOT.OFFERS}]`, {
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
