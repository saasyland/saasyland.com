import { env } from "cloudflare:workers"

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { VendorDouble } from "~/src/platform/testing/lib/vendor-double"

import { rewriteStarCount } from "~/src/integrations/github/github.rewrite"

import { STAR_COUNT_SLOT, STAR_COUNT_STAMP } from "~/src/data/repository-stars"

type Handlers = HTMLRewriterElementContentHandlers

const CACHE_KEY = "github:saasyland/saasyland.com:stars"
const STARS = 12_345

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
        if (typeof text !== "string") {
          throw new TypeError("The element double takes text only")
        }

        content.push(text)
      },
    } satisfies VendorDouble<Element, "setAttribute" | "setInnerContent">,
    set,
  }
}

const runElement = async ({ element, selector }: { readonly element: object; readonly selector: string }): Promise<void> => {
  const handlers = rewriteHandlers.get(selector)
  if (!handlers?.element) {
    throw new Error(`The star count rewrite registered no ${selector} element handler`)
  }

  await Reflect.apply(handlers.element.bind(handlers), handlers, [element])
}

const rewritten = async (locale: "de-DE" | "en-US" = "en-US") => {
  const page = new Response("<html><body></body></html>")
  transformPage.mockImplementation((response) => response)

  expect(rewriteStarCount({ locale, page, request: new Request("https://localhost/") })).toBe(page)

  const body = fakeElement()
  const slot = fakeElement()
  await runElement({ element: body.element, selector: "body" })
  await runElement({ element: slot.element, selector: `[${STAR_COUNT_SLOT}]` })

  return { content: slot.content, stamp: body.set }
}

beforeEach(() => {
  vi.stubGlobal("HTMLRewriter", TestHTMLRewriter)
})

afterEach(() => {
  rewriteHandlers.clear()
  transformPage.mockReset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("rewriteStarCount", () => {
  it.each([
    { locale: "en-US", shown: "12,345" },
    { locale: "de-DE", shown: "12.345" },
  ] as const)(
    "writes the cached count into every star slot, formatted for $locale, and stamps it on the body",
    async ({ locale, shown }) => {
      await env.CACHE.put(CACHE_KEY, JSON.stringify({ count: STARS }))

      const { content, stamp } = await rewritten(locale)

      expect(content).toStrictEqual([shown])
      expect(stamp).toStrictEqual([[STAR_COUNT_STAMP, String(STARS)]])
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
    expect(logged).toHaveBeenCalledWith("[github] the star count could not be read", failure)
  })
})
