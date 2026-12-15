import { env } from "cloudflare:workers"

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { loggedError } from "~/src/platform/testing/lib/log"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { STAR_COUNT_SLOT, STAR_COUNT_STAMP } from "~/src/data/repository-stars"

import { rewriteStarCount } from "~/src/lib/github.rewrite"

type Handlers = HTMLRewriterElementContentHandlers

const CACHE_KEY = "github:saasyland/saasyland.com:stars"
const STARS = 12_345

const rewriteHandlers = new Map<string, Handlers>()
const transformPage = vi.fn<(page: Response) => Response>()

class TestHTMLRewriter {
  on(selector: string, handlers: Handlers): this {
    rewriteHandlers.set(selector, handlers)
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
      setAttribute: (name: string, value: string) => {
        set.push([name, value])
      },
      setInnerContent: (text: string) => {
        content.push(text)
      },
    },
    set,
  }
}

const runElement = async (selector: string, element: object): Promise<void> => {
  const handlers = rewriteHandlers.get(selector)
  if (handlers?.element === undefined) {
    throw new Error(`The star count rewrite registered no ${selector} element handler`)
  }
  await Reflect.apply(handlers.element.bind(handlers), handlers, [element])
}

const rewritten = async (locale: "de-DE" | "en-US" = "en-US") => {
  const page = new Response("<html><body></body></html>")
  transformPage.mockImplementation((response) => response)

  expect(rewriteStarCount(page, { locale })).toBe(page)

  const body = fakeElement()
  const slot = fakeElement()
  await runElement("body", body.element)
  await runElement(`[${STAR_COUNT_SLOT}]`, slot.element)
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
      await env.CACHE.put(CACHE_KEY, JSON.stringify({ count: STARS, fetchedAt: Date.now() }))

      const { content, stamp } = await rewritten(locale)

      expect(content).toStrictEqual([shown])
      expect(stamp).toStrictEqual([[STAR_COUNT_STAMP, String(STARS)]])
    },
  )

  it("leaves the slots empty, for their placeholder, and logs why when GitHub cannot be asked and nothing is cached", async () => {
    await env.CACHE.delete(CACHE_KEY)
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: HTTP_STATUS.SERVICE_UNAVAILABLE }))
    const logged = vi.spyOn(console, "error").mockReturnValue()

    const { content, stamp } = await rewritten()

    expect(content).toStrictEqual([])
    expect(stamp).toStrictEqual([])
    expect(logged).toHaveBeenCalledWith({ error: loggedError(), message: "the GitHub star count could not be read" })
  })
})
