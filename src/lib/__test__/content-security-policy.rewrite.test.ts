import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { runElementHandler } from "~/src/platform/testing/lib/run-element-handler"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

import { withNonce } from "~/src/lib/content-security-policy.rewrite"

const NONCE = "0123456789abcdef0123456789abcdef"

const rewriteHandlers = vi.fn<(selector: string, handlers: HTMLRewriterElementContentHandlers) => void>()

class TestHTMLRewriter implements HTMLRewriter {
  on(selector: string, handlers: HTMLRewriterElementContentHandlers): this {
    rewriteHandlers(selector, handlers)

    return this
  }

  onDocument(): this {
    return this
  }

  transform(page: Response): Response {
    return new Response(`rewritten ${page.status}`)
  }
}

const attributesSetOn = async (selector: string): Promise<unknown[][]> => {
  const setAttribute = vi.fn<(name: string, value: string) => void>()
  await runElementHandler({ element: { setAttribute }, registered: rewriteHandlers.mock.calls, selector })

  return setAttribute.mock.calls
}

beforeEach(() => {
  rewriteHandlers.mockReset()
  vi.stubGlobal("HTMLRewriter", TestHTMLRewriter)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe("withNonce", () => {
  it("streams the page through the rewriter", async () => {
    const page = withNonce({ nonce: NONCE, page: new Response("<html></html>") })

    expect(await page.text()).toBe("rewritten 200")
    expect(rewriteHandlers.mock.calls.map(([selector]) => selector)).toStrictEqual([
      `script:not([type="${CONTENT_TYPE.LD_JSON}"])`,
      'link[rel="modulepreload"]',
      "[nonce]",
      'meta[property="csp-nonce"]',
    ])
  })

  it.each([`script:not([type="${CONTENT_TYPE.LD_JSON}"])`, 'link[rel="modulepreload"]', "[nonce]"])(
    "gives %s the nonce of this response, replacing the one prerendering baked in",
    async (selector) => {
      withNonce({ nonce: NONCE, page: new Response("<html></html>") })

      expect(await attributesSetOn(selector)).toStrictEqual([["nonce", NONCE]])
    },
  )

  it("tells the router the nonce of this response, so the scripts it adds in the browser match the header", async () => {
    withNonce({ nonce: NONCE, page: new Response("<html></html>") })

    expect(await attributesSetOn('meta[property="csp-nonce"]')).toStrictEqual([["content", NONCE]])
  })
})
