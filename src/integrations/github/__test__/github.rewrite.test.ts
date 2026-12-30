import { env } from "cloudflare:workers"

import { afterEach, assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { rewriteStarCount } from "~/src/integrations/github/github.rewrite"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"
import type { VendorDouble } from "~/src/modules/_core/types/vendor-double"

import { cacheValue } from "~/src/lib/testing/lib/cached-value"
import { runElementHandler } from "~/src/lib/testing/lib/run-element-handler"

const CACHE_KEY = "github:saasyland/saasyland.com:stars"
const STARS = 12_345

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

const fakeElement = () => {
  const content: string[] = []
  const set: [string, string][] = []

  return {
    content,
    element: {
      setAttribute: (name, value) => {
        set.push([name, value])
      },

      setInnerContent: (text) => {
        assert(typeof text === "string", "The element double takes text only")
        content.push(text)
      },
    } satisfies VendorDouble<Element, "setAttribute" | "setInnerContent">,
    set,
  }
}

const rewritten = async (locale: typeof I18N.SUPPORTED_LOCALE.DE_DE | typeof I18N.SUPPORTED_LOCALE.EN_US = I18N.SUPPORTED_LOCALE.EN_US) => {
  const page = new Response("<html><body></body></html>")
  transformPage.mockImplementation((response) => response)

  expect(rewriteStarCount({ locale, page, request: new Request("https://localhost/") })).toBe(page)

  const body = fakeElement()
  const slot = fakeElement()
  await runElementHandler({ element: body.element, registered: rewriteHandlers, selector: "body" })
  await runElementHandler({ element: slot.element, registered: rewriteHandlers, selector: `[${STAR_COUNT.SLOT}]` })

  return { content: slot.content, stamp: body.set }
}

beforeEach(() => {
  vi.stubGlobal("HTMLRewriter", TestHTMLRewriter)
})

afterEach(() => {
  rewriteHandlers.clear()
  transformPage.mockReset()
})

describe(rewriteStarCount, () => {
  it.each([
    { locale: I18N.SUPPORTED_LOCALE.EN_US, shown: "12,345" },
    { locale: I18N.SUPPORTED_LOCALE.DE_DE, shown: "12.345" },
  ] as const)(
    "writes the cached count into every star slot, formatted for $locale, and stamps it on the body",
    async ({ locale, shown }) => {
      await cacheValue({ key: CACHE_KEY, value: { count: STARS } })

      const { content, stamp } = await rewritten(locale)

      expect(content).toStrictEqual([shown])
      expect(stamp).toStrictEqual([[STAR_COUNT.STAMP, String(STARS)]])
    },
  )

  it("leaves the slots empty for their placeholder when nothing is cached, and neither asks GitHub nor writes KV nor logs", async () => {
    await env.CACHE.delete(CACHE_KEY)
    const fetch = vi.spyOn(globalThis, "fetch")
    const put = vi.spyOn(env.CACHE, "put")
    const logged = vi.spyOn(console, "error")

    const { content, stamp } = await rewritten()

    expect(content).toStrictEqual([])
    expect(stamp).toStrictEqual([])
    expect(fetch).not.toHaveBeenCalled()
    expect(put).not.toHaveBeenCalled()
    expect(logged).not.toHaveBeenCalled()
  })

  it("leaves the slots empty and logs why when KV cannot be read", async () => {
    const failure = new Error("KV unavailable")
    vi.spyOn(env.CACHE, "get").mockRejectedValue(failure)
    const logged = vi.spyOn(console, "error").mockReturnValue()

    const { content, stamp } = await rewritten()

    expect(content).toStrictEqual([])
    expect(stamp).toStrictEqual([])
    expect(logged).toHaveBeenCalledWith({ event: LOG_EVENT.GITHUB.STAR_COUNT }, failure)
  })
})
