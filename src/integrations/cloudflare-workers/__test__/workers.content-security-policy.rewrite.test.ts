import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { withNonce } from "~/src/integrations/cloudflare-workers/workers.content-security-policy.rewrite"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

import { runElementHandler } from "~/src/lib/testing/lib/run-element-handler"

const NONCE = "0123456789abcdef0123456789abcdef"

const rewriteHandlers = vi.fn<(selector: string, handlers: HTMLRewriterElementContentHandlers) => void>()

const transformPage = (page: Response): Response => new Response(`rewritten ${page.status}`)

class TestHTMLRewriter implements HTMLRewriter {
  public readonly transform = transformPage

  public on(selector: string, handlers: HTMLRewriterElementContentHandlers): this {
    rewriteHandlers(selector, handlers)

    return this
  }

  public onDocument(): this {
    return this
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

    await expect(page.text()).resolves.toBe("rewritten 200")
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

      await expect(attributesSetOn(selector)).resolves.toStrictEqual([["nonce", NONCE]])
    },
  )

  it("tells the router the nonce of this response, so the scripts it adds in the browser match the header", async () => {
    withNonce({ nonce: NONCE, page: new Response("<html></html>") })

    await expect(attributesSetOn('meta[property="csp-nonce"]')).resolves.toStrictEqual([["content", NONCE]])
  })
})
