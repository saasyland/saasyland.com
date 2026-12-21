import { env } from "cloudflare:workers"

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { VendorDouble } from "~/src/platform/testing/lib/vendor-double"
import { revokePolarScope } from "~/src/platform/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { POLAR_LOG_EVENT, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"
import { refreshPriceSnapshot } from "~/src/integrations/polar/polar.price-snapshot"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { COUNTRY_HEADER } from "~/src/modules/_core/constants/api"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { PPP_ATTRIBUTE, PPP_COOKIE, PPP_DECLINED, TIER_PRICE_SLOT, parseTierPrices } from "~/src/modules/license/license.pricing"
import { rewriteTierPrices } from "~/src/modules/license/license.rewrite"

import { toScriptJson } from "~/src/lib/script-json"

type Handlers = HTMLRewriterElementContentHandlers

const rewriteHandlers = new Map<string, Handlers>()
const transformPage = vi.fn<(page: Response) => Response>()

class TestHTMLRewriter implements HTMLRewriter {
  on(selector: string, handlers: Handlers): this {
    rewriteHandlers.set(selector, handlers)

    return this
  }

  onDocument(): this {
    return this
  }

  transform(page: Response): Response {
    return transformPage(page)
  }
}

const OFFERS_SCRIPT = `script[${TIER_PRICE_SLOT.OFFERS}]`

const spaced = (text: string): string => text.replaceAll(/\s/gu, " ")

const fakeElement = (attributes: Readonly<Record<string, string>> = {}) => {
  const content: string[] = []
  const removed: string[] = []
  const set: [string, string][] = []

  return {
    content,
    element: {
      getAttribute: (name) => attributes[name] ?? null,

      removeAttribute: (name) => {
        removed.push(name)
      },

      setAttribute: (name, value) => {
        set.push([name, value])
      },

      setInnerContent: (text) => {
        if (typeof text !== "string") {
          throw new TypeError("The element double takes text only")
        }

        content.push(text)
      },
    } satisfies VendorDouble<Element, "getAttribute" | "removeAttribute" | "setAttribute" | "setInnerContent">,
    removed,
    set,
  }
}

const runElement = async ({ element, selector }: { readonly element: object; readonly selector: string }): Promise<void> => {
  const handlers = rewriteHandlers.get(selector)
  if (!handlers?.element) {
    throw new Error(`The price rewrite registered no ${selector} element handler`)
  }

  await Reflect.apply(handlers.element.bind(handlers), handlers, [element])
}

const fill = async ({
  attribute,
  attributes,
}: {
  readonly attribute: string
  readonly attributes: Readonly<Record<string, string>>
}): Promise<string[]> => {
  const { content, element } = fakeElement(attributes)
  await runElement({ element, selector: `[${attribute}]` })

  return content.map((text) => spaced(text))
}

const rewrite = ({ cookie = "", country = "", locale = "en-US" }: { cookie?: string; country?: string; locale?: SupportedLocale } = {}) => {
  const headers = Object.entries({ [COUNTRY_HEADER]: country, Cookie: cookie }).filter(([, value]) => value.length > 0)

  return rewriteTierPrices({
    locale,
    page: new Response("<html><body></body></html>"),
    request: new Request("https://localhost/", { headers }),
  })
}

const stampOf = async () => {
  const { element, set } = fakeElement()
  await runElement({ element, selector: "body" })

  return set
}

const runOffers = async (json: string): Promise<{ removed: number; replaced: string[] }> => {
  const handlers = rewriteHandlers.get(OFFERS_SCRIPT)
  if (!handlers?.text) {
    throw new Error("The price rewrite registered no structured data handler")
  }

  const replaced: string[] = []
  const removed: string[] = []
  const half = Math.floor(json.length / 2)
  const chunks = [
    [json.slice(0, half), false],
    [json.slice(half), false],
    ["", true],
  ] as const
  const chunkOf = ([text, lastInTextNode]: (typeof chunks)[number]) => ({
    lastInTextNode,

    remove: () => {
      removed.push(text)
    },

    replace: (content: string) => {
      replaced.push(content)
    },

    text,
  })
  for (const chunk of chunks) {
    await Reflect.apply(handlers.text.bind(handlers), handlers, [chunkOf(chunk)])
  }

  return { removed: removed.length, replaced }
}

const offersFrom = async (json: string): Promise<string[]> => {
  const { replaced } = await runOffers(json)

  return replaced
}

const productNode = (sku: string) => ({ "@type": "Product", name: `<${sku}>`, offers: { "@type": "Offer" }, sku })

const applicationNode = (skus: readonly string[]) => ({
  "@type": "SoftwareApplication",
  offers: skus.map((sku) => ({ "@type": "Offer", sku })),
})

beforeEach(() => {
  rewriteHandlers.clear()
  transformPage.mockReset()
  transformPage.mockImplementation((page) => page)
  vi.stubGlobal("HTMLRewriter", TestHTMLRewriter)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("the tier prices the Worker writes into a page", () => {
  beforeEach(async () => {
    await refreshPriceSnapshot()
  })

  it("stamps the body with the regular prices from Polar and fills each price slot in the page's locale", async () => {
    rewrite({ country: "US", locale: "de-DE" })

    const [[name, stamp] = []] = await stampOf()
    expect(name).toBe(TIER_PRICE_SLOT.STAMP)
    expect(parseTierPrices(stamp ?? "")).toStrictEqual({
      currency: "USD",
      tiers: {
        [LICENSE_TIER.AGENCY]: { regular: LICENSE_TEST_PRICES.agency },
        [LICENSE_TIER.COMPLETE]: { regular: LICENSE_TEST_PRICES.complete },
        [LICENSE_TIER.CORE]: { regular: LICENSE_TEST_PRICES.core },
      },
    })
    expect(await fill({ attribute: TIER_PRICE_SLOT.PRICE, attributes: { [TIER_PRICE_SLOT.PRICE]: LICENSE_TIER.CORE } })).toStrictEqual([
      "249 $",
    ])
    expect(await fill({ attribute: TIER_PRICE_SLOT.HOURS, attributes: { [TIER_PRICE_SLOT.HOURS]: LICENSE_TIER.CORE } })).toStrictEqual([
      "2 Stunden",
    ])
    expect(
      await fill({ attribute: TIER_PRICE_SLOT.REGIONAL_PRICE, attributes: { [TIER_PRICE_SLOT.REGIONAL_PRICE]: LICENSE_TIER.CORE } }),
    ).toStrictEqual([])
    expect(
      await fill({ attribute: TIER_PRICE_SLOT.REGIONAL_TEXT, attributes: { [TIER_PRICE_SLOT.REGIONAL_TEXT]: "Regional pricing" } }),
    ).toStrictEqual([])
    expect(await fill({ attribute: TIER_PRICE_SLOT.REGION, attributes: {} })).toStrictEqual([])
    expect(await fill({ attribute: TIER_PRICE_SLOT.REGIONAL_DISCOUNT, attributes: {} })).toStrictEqual([])
  })

  it.each([
    { discount: "30%", locale: "en-US", price: "$174", region: "Poland" },
    { discount: "30%", locale: "pl-PL", price: "174 USD", region: "Polska" },
  ] as const)("adds the regional price, the region and its discount for a buyer in Poland in $locale", async (expected) => {
    rewrite({ country: "pl", locale: expected.locale })

    const set = await stampOf()
    const [[, stamp] = []] = set
    expect(set.map(([name]) => name)).toStrictEqual([TIER_PRICE_SLOT.STAMP, PPP_ATTRIBUTE])
    expect(parseTierPrices(stamp ?? "")).toMatchObject({
      region: { country: "PL", discount: 0.3 },
      tiers: { [LICENSE_TIER.CORE]: { regional: 174, regular: LICENSE_TEST_PRICES.core } },
    })
    expect(
      await fill({ attribute: TIER_PRICE_SLOT.REGIONAL_PRICE, attributes: { [TIER_PRICE_SLOT.REGIONAL_PRICE]: LICENSE_TIER.CORE } }),
    ).toStrictEqual([expected.price])
    expect(await fill({ attribute: TIER_PRICE_SLOT.REGION, attributes: {} })).toStrictEqual([expected.region])
    expect(await fill({ attribute: TIER_PRICE_SLOT.REGIONAL_DISCOUNT, attributes: {} })).toStrictEqual([expected.discount])
    expect(
      await fill({ attribute: TIER_PRICE_SLOT.REGIONAL_TEXT, attributes: { [TIER_PRICE_SLOT.REGIONAL_TEXT]: "Regional pricing" } }),
    ).toStrictEqual(["Regional pricing"])
    expect(await fill({ attribute: TIER_PRICE_SLOT.REGIONAL_TEXT, attributes: {} })).toStrictEqual([""])
  })

  it("fills no slot that names no tier", async () => {
    rewrite()

    expect(await fill({ attribute: TIER_PRICE_SLOT.PRICE, attributes: { [TIER_PRICE_SLOT.PRICE]: "enterprise" } })).toStrictEqual([])
    expect(await fill({ attribute: TIER_PRICE_SLOT.PRICE, attributes: {} })).toStrictEqual([])
  })

  it.each([
    { checked: true, cookie: "" },
    { checked: false, cookie: `${PPP_COOKIE}=${PPP_DECLINED}` },
  ])("keeps the regional pricing checkbox checked: $checked, for the cookie $cookie", async ({ checked, cookie }) => {
    rewrite({ cookie, country: "PL" })

    const { element, removed } = fakeElement()
    await runElement({ element, selector: ".ppp-offer input" })
    expect(removed).toStrictEqual(checked ? [] : ["checked"])
  })

  it("gives each tier's offer in the structured data its regular price and currency, and leaves every other node alone", async () => {
    rewrite({ country: "PL" })
    const organization = { "@id": "#organization", "@type": "Organization" }
    const json = toScriptJson({
      "@context": "https://schema.org",
      "@graph": [organization, productNode(LICENSE_TIER.CORE), productNode("other")],
    })

    const { removed, replaced } = await runOffers(json)
    const [written = ""] = replaced

    expect(removed).toBe(2)
    expect(replaced).toHaveLength(1)
    expect(written).not.toContain("<")
    expect(JSON.parse(written)).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        organization,
        { ...productNode(LICENSE_TIER.CORE), offers: { "@type": "Offer", price: LICENSE_TEST_PRICES.core, priceCurrency: "USD" } },
        productNode("other"),
      ],
    })
  })

  it("gives the application's offer for each tier its regular price and currency, and leaves any other offer alone", async () => {
    rewrite({ country: "PL" })
    const json = toScriptJson({ "@graph": [applicationNode([LICENSE_TIER.CORE, "other"])] })

    const [replaced] = await offersFrom(json)

    expect(JSON.parse(replaced ?? "")).toStrictEqual({
      "@graph": [
        {
          "@type": "SoftwareApplication",
          offers: [
            { "@type": "Offer", price: LICENSE_TEST_PRICES.core, priceCurrency: "USD", sku: LICENSE_TIER.CORE },
            { "@type": "Offer", sku: "other" },
          ],
        },
      ],
    })
  })

  it("leaves structured data it cannot read as it is", async () => {
    rewrite()

    expect(await offersFrom("{not json")).toStrictEqual(["{not json"])
    expect(await offersFrom('{"name":"no graph"}')).toStrictEqual(['{"name":"no graph"}'])
  })

  it("transforms the page it is given", () => {
    const page = rewrite()

    expect(transformPage).toHaveBeenCalledOnce()
    expect(page).toBeInstanceOf(Response)
  })
})

describe("a page served while no price snapshot is stored", () => {
  it("is left as it is, without asking Polar", async () => {
    revokePolarScope(POLAR_SCOPE.PRODUCTS)
    rewrite({ country: "PL" })

    expect(await stampOf()).toStrictEqual([])
    expect(await fill({ attribute: TIER_PRICE_SLOT.PRICE, attributes: { [TIER_PRICE_SLOT.PRICE]: LICENSE_TIER.CORE } })).toStrictEqual([])
    expect(await offersFrom('{"@graph":[]}')).toStrictEqual(['{"@graph":[]}'])
    expect(takeProviderRefusals()).toStrictEqual([])
  })
})

describe("a page served while KV does not answer", () => {
  it("is left as it is, and the failure is logged once", async () => {
    const failure = new Error("KV GET failed: 503")
    vi.spyOn(env.CACHE, "get").mockRejectedValueOnce(failure)
    const logged = vi.spyOn(console, "error").mockReturnValue()
    rewrite({ country: "PL" })

    expect(await stampOf()).toStrictEqual([])
    expect(await fill({ attribute: TIER_PRICE_SLOT.PRICE, attributes: { [TIER_PRICE_SLOT.PRICE]: LICENSE_TIER.CORE } })).toStrictEqual([])
    expect(await offersFrom('{"@graph":[]}')).toStrictEqual(['{"@graph":[]}'])
    expect(logged.mock.calls).toStrictEqual([[{ event: POLAR_LOG_EVENT.PRICE_SNAPSHOT_UNREAD }, failure]])
  })
})
