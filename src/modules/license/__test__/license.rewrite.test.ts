import { env } from "cloudflare:workers"

import { assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { refreshPriceSnapshot } from "~/src/integrations/polar/polar.prices"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import type { VendorDouble } from "~/src/modules/_core/types/vendor-double"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"
import { parseTierPrices } from "~/src/modules/license/license.pricing"
import { rewriteTierPrices } from "~/src/modules/license/license.rewrite"

import { toScriptJson } from "~/src/lib/encoding/script-json"
import { present } from "~/src/lib/testing/lib/present"
import { runElementHandler } from "~/src/lib/testing/lib/run-element-handler"
import { revokePolarScope } from "~/src/lib/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

const rewriteHandlers = new Map<string, HTMLRewriterElementContentHandlers>()
const transformPage = vi.fn<(page: Response) => Response>()

class TestHTMLRewriter implements HTMLRewriter {
  public readonly transform = transformPage

  public on(selector: string, handlers: HTMLRewriterElementContentHandlers): this {
    rewriteHandlers.set(selector, handlers)

    return this
  }

  public onDocument(): this {
    return this
  }
}

const OFFERS_SCRIPT = `script[${LICENSE.TIER_PRICE_SLOT.OFFERS}]`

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
        assert(typeof text === "string", "The element double takes text only")
        content.push(text)
      },
    } satisfies VendorDouble<Element, "getAttribute" | "removeAttribute" | "setAttribute" | "setInnerContent">,
    removed,
    set,
  }
}

const fill = async ({
  attribute,
  attributes,
}: {
  readonly attribute: string
  readonly attributes: Readonly<Record<string, string>>
}): Promise<string[]> => {
  const { content, element } = fakeElement(attributes)
  await runElementHandler({ element, registered: rewriteHandlers, selector: `[${attribute}]` })

  return content.map((text) => spaced(text))
}

const rewrite = ({
  cookie,
  country,
  locale = I18N.SUPPORTED_LOCALE.EN_US,
}: { cookie?: string; country?: string; locale?: I18n["locale"] } = {}) => {
  const headers = Object.entries({ [HTTP.HEADER.COUNTRY]: country, Cookie: cookie }).flatMap(([name, value]): [string, string][] =>
    value ? [[name, value]] : [],
  )

  return rewriteTierPrices({
    locale,
    page: new Response("<html><body></body></html>"),
    request: new Request("https://localhost/", { headers }),
  })
}

const stampOf = async () => {
  const { element, set } = fakeElement()
  await runElementHandler({ element, registered: rewriteHandlers, selector: "body" })

  return set
}

const runOffers = async (json: string): Promise<{ removed: number; replaced: string[] }> => {
  const handlers = rewriteHandlers.get(OFFERS_SCRIPT)
  const readText = handlers?.text?.bind(handlers)
  assert(readText, "The price rewrite registered no structured data handler")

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
  await Array.fromAsync(chunks, async (chunk) => {
    await Reflect.apply(readText, handlers, [chunkOf(chunk)])
  })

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

describe("the tier prices the Worker writes into a page", () => {
  beforeEach(async () => {
    await refreshPriceSnapshot()
  })

  it("stamps the body with the regular prices from Polar and fills each price slot in the page's locale", async () => {
    rewrite({ country: "US", locale: I18N.SUPPORTED_LOCALE.DE_DE })

    const [[name, stamp] = []] = await stampOf()

    expect(name).toBe(LICENSE.TIER_PRICE_SLOT.STAMP)
    expect(parseTierPrices(present(stamp))).toStrictEqual({
      currency: DEFAULT_CURRENCY.CODE,
      tiers: {
        [LICENSE.TIER.AGENCY]: { regular: LICENSE_TEST_PRICES.agency },
        [LICENSE.TIER.COMPLETE]: { regular: LICENSE_TEST_PRICES.complete },
        [LICENSE.TIER.CORE]: { regular: LICENSE_TEST_PRICES.core },
      },
    })
    await expect(
      fill({ attribute: LICENSE.TIER_PRICE_SLOT.PRICE, attributes: { [LICENSE.TIER_PRICE_SLOT.PRICE]: LICENSE.TIER.CORE } }),
    ).resolves.toStrictEqual(["249 $"])
    await expect(
      fill({ attribute: LICENSE.TIER_PRICE_SLOT.HOURS, attributes: { [LICENSE.TIER_PRICE_SLOT.HOURS]: LICENSE.TIER.CORE } }),
    ).resolves.toStrictEqual(["2 Stunden"])
    await expect(
      fill({
        attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_PRICE,
        attributes: { [LICENSE.TIER_PRICE_SLOT.REGIONAL_PRICE]: LICENSE.TIER.CORE },
      }),
    ).resolves.toStrictEqual([])
    await expect(
      fill({
        attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT,
        attributes: { [LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT]: "Regional pricing" },
      }),
    ).resolves.toStrictEqual([])
    await expect(fill({ attribute: LICENSE.TIER_PRICE_SLOT.REGION, attributes: {} })).resolves.toStrictEqual([])
    await expect(fill({ attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_DISCOUNT, attributes: {} })).resolves.toStrictEqual([])
  })

  it.each([
    { discount: "30%", locale: I18N.SUPPORTED_LOCALE.EN_US, price: "$174", region: "Poland" },
    { discount: "30%", locale: I18N.SUPPORTED_LOCALE.PL_PL, price: "174 USD", region: "Polska" },
  ] as const)("adds the regional price, the region and its discount for a buyer in Poland in $locale", async (expected) => {
    rewrite({ country: "pl", locale: expected.locale })

    const set = await stampOf()
    const [[, stamp] = []] = set

    expect(set.map(([name]) => name)).toStrictEqual([LICENSE.TIER_PRICE_SLOT.STAMP, LICENSE.PPP.ATTRIBUTE])
    expect(parseTierPrices(present(stamp))).toMatchObject({
      region: { country: "PL", discount: 0.3 },
      tiers: { [LICENSE.TIER.CORE]: { regional: 174, regular: LICENSE_TEST_PRICES.core } },
    })
    await expect(
      fill({
        attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_PRICE,
        attributes: { [LICENSE.TIER_PRICE_SLOT.REGIONAL_PRICE]: LICENSE.TIER.CORE },
      }),
    ).resolves.toStrictEqual([expected.price])
    await expect(fill({ attribute: LICENSE.TIER_PRICE_SLOT.REGION, attributes: {} })).resolves.toStrictEqual([expected.region])
    await expect(fill({ attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_DISCOUNT, attributes: {} })).resolves.toStrictEqual([expected.discount])
    await expect(
      fill({
        attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT,
        attributes: { [LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT]: "Regional pricing" },
      }),
    ).resolves.toStrictEqual(["Regional pricing"])
    await expect(fill({ attribute: LICENSE.TIER_PRICE_SLOT.REGIONAL_TEXT, attributes: {} })).resolves.toStrictEqual([""])
  })

  it("fills no slot that names no tier", async () => {
    rewrite()

    await expect(
      fill({ attribute: LICENSE.TIER_PRICE_SLOT.PRICE, attributes: { [LICENSE.TIER_PRICE_SLOT.PRICE]: "enterprise" } }),
    ).resolves.toStrictEqual([])
    await expect(fill({ attribute: LICENSE.TIER_PRICE_SLOT.PRICE, attributes: {} })).resolves.toStrictEqual([])
  })

  it.each([
    { checked: true, cookie: "", dropped: [] },
    { checked: false, cookie: `${LICENSE.PPP.COOKIE}=${LICENSE.PPP.DECLINED}`, dropped: ["checked"] },
  ])("keeps the regional pricing checkbox checked: $checked, for the cookie $cookie", async ({ cookie, dropped }) => {
    rewrite({ cookie, country: "PL" })

    const { element, removed } = fakeElement()
    await runElementHandler({ element, registered: rewriteHandlers, selector: ".ppp-offer input" })

    expect(removed).toStrictEqual(dropped)
  })

  it("transforms the page it is given", () => {
    const page = rewrite()

    expect(transformPage).toHaveBeenCalledOnce()
    expect(page).toBeInstanceOf(Response)
  })
})

describe("the tier prices the Worker writes into the structured data", () => {
  beforeEach(async () => {
    await refreshPriceSnapshot()
  })

  it("gives each tier's offer in the structured data its regular price and currency, and leaves every other node alone", async () => {
    rewrite({ country: "PL" })
    const organization = { "@id": "#organization", "@type": "Organization" }
    const json = toScriptJson({
      "@context": "https://schema.org",
      "@graph": [organization, productNode(LICENSE.TIER.CORE), productNode("other")],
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
        {
          ...productNode(LICENSE.TIER.CORE),
          offers: { "@type": "Offer", price: LICENSE_TEST_PRICES.core, priceCurrency: DEFAULT_CURRENCY.CODE },
        },
        productNode("other"),
      ],
    })
  })

  it("gives the application's offer for each tier its regular price and currency, and leaves any other offer alone", async () => {
    rewrite({ country: "PL" })
    const json = toScriptJson({ "@graph": [applicationNode([LICENSE.TIER.CORE, "other"])] })

    const [replaced] = await offersFrom(json)

    expect(JSON.parse(present(replaced))).toStrictEqual({
      "@graph": [
        {
          "@type": "SoftwareApplication",
          offers: [
            { "@type": "Offer", price: LICENSE_TEST_PRICES.core, priceCurrency: DEFAULT_CURRENCY.CODE, sku: LICENSE.TIER.CORE },
            { "@type": "Offer", sku: "other" },
          ],
        },
      ],
    })
  })

  it("leaves structured data it cannot read as it is", async () => {
    rewrite()

    await expect(offersFrom("{not json")).resolves.toStrictEqual(["{not json"])
    await expect(offersFrom('{"name":"no graph"}')).resolves.toStrictEqual(['{"name":"no graph"}'])
  })
})

describe("a page served while no price snapshot is stored", () => {
  it("is left as it is, without asking Polar", async () => {
    revokePolarScope(POLAR.SCOPE.PRODUCTS)
    rewrite({ country: "PL" })

    await expect(stampOf()).resolves.toStrictEqual([])
    await expect(
      fill({ attribute: LICENSE.TIER_PRICE_SLOT.PRICE, attributes: { [LICENSE.TIER_PRICE_SLOT.PRICE]: LICENSE.TIER.CORE } }),
    ).resolves.toStrictEqual([])
    await expect(offersFrom('{"@graph":[]}')).resolves.toStrictEqual(['{"@graph":[]}'])
    expect(takeProviderRefusals()).toStrictEqual([])
  })
})

describe("a page served while KV does not answer", () => {
  it("is left as it is, and the failure is logged once", async () => {
    const failure = new Error("KV GET failed: 503")
    vi.spyOn(env.CACHE, "get").mockRejectedValueOnce(failure)
    const logged = vi.spyOn(console, "error").mockReturnValue()
    rewrite({ country: "PL" })

    await expect(stampOf()).resolves.toStrictEqual([])
    await expect(
      fill({ attribute: LICENSE.TIER_PRICE_SLOT.PRICE, attributes: { [LICENSE.TIER_PRICE_SLOT.PRICE]: LICENSE.TIER.CORE } }),
    ).resolves.toStrictEqual([])
    await expect(offersFrom('{"@graph":[]}')).resolves.toStrictEqual(['{"@graph":[]}'])
    expect(logged.mock.calls).toStrictEqual([[{ event: LOG_EVENT.POLAR.PRICE_SNAPSHOT }, failure]])
  })
})
