import { documentPolicy } from "~/src/integrations/cloudflare-workers/workers.content-security-policy"
import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LICENSE } from "~/src/modules/license/license.constants"

import { TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TEST_POLAR } from "~/e2e/data/polar-settings"
import { expect, test } from "~/e2e/fixtures/auth"
import { checkoutOverlay, payInCheckoutOverlay } from "~/e2e/fixtures/polar-checkout"
import { ROUTES } from "~/src/routes"

const POLICY_HEADER = "content-security-policy"
const PRERENDERED_PAGES = [
  ROUTES.HOME,
  `${ROUTES.DOCS.INDEX}/features/security`,
  `${ROUTES.BLOG.INDEX}/ai-coding-agents-repository-readiness`,
]
const RENDERED_PAGES = [ROUTES.AUTH.SIGN_IN, ROUTES.COURSES.INDEX]
const NONCE = /'nonce-(?<nonce>[\da-f]{32})'/u
const SCRIPT_TAG = /<script\b[^>]*>/giu
const MODULE_PRELOAD = /<link\b[^>]*\brel="modulepreload"[^>]*>/giu
const DATA_BLOCK = /\btype="application\/ld\+json"/u
const ROUTER_NONCE = /<meta property="csp-nonce" content="(?<nonce>[\da-f]{32})"\s*\/>/u

const policyNonce = (policy = ""): string => NONCE.exec(policy)?.groups?.["nonce"] ?? ""

test.describe("content security policy", () => {
  for (const path of [...PRERENDERED_PAGES, ...RENDERED_PAGES]) {
    test(`${path} gets a new nonce with every response, in its header and on every script`, async ({ appPage, request }) => {
      const first = await request.get(path)
      const second = await request.get(path)
      const nonce = policyNonce(first.headers()[POLICY_HEADER])
      const html = await first.text()

      expect(first.headers()[POLICY_HEADER]).toBe(documentPolicy({ frameSources: [polarCheckoutOrigin(TEST_POLAR.POLAR_SERVER)], nonce }))
      expect(policyNonce(second.headers()[POLICY_HEADER])).not.toBe(nonce)
      expect(
        Array.from(html.matchAll(SCRIPT_TAG), ([tag]) => tag).filter((tag) => !DATA_BLOCK.test(tag) && !tag.includes(` nonce="${nonce}"`)),
      ).toStrictEqual([])
      expect(Array.from(html.matchAll(MODULE_PRELOAD), ([tag]) => tag).filter((tag) => !tag.includes(` nonce="${nonce}"`))).toStrictEqual(
        [],
      )
      expect(ROUTER_NONCE.exec(html)?.groups?.["nonce"]).toBe(nonce)
      expect(html).not.toContain('http-equiv="Content-Security-Policy"')
      expect(first.headers()["cache-control"]).toBe(HTTP.CACHE_CONTROL.REVALIDATE)
      expect(first.headers()["etag"]).toBeUndefined()

      await appPage.open(path)
    })
  }

  test("the admin console runs under its policy", async ({ appPage, authPage, page }) => {
    await authPage.signIn(TEST_ADMIN.email)
    await expect(page).toHaveURL(ROUTES.ADMIN.INDEX)
    await appPage.waitForAppReady()

    await appPage.open(ROUTES.ADMIN.COURSES.INDEX)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  })

  test("a customer pays in Polar's checkout over the workspace under its policy, which frames only Polar's checkout", async ({
    appPage,
    authPage,
    page,
  }) => {
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(ROUTES.APP.INDEX)
    const response = await appPage.open(`${ROUTES.APP.INDEX}?tier=${LICENSE.TIER.COMPLETE}`)
    const policy = response?.headers()[POLICY_HEADER]
    const frameSources = policy?.split("; ").filter((directive) => directive.startsWith("frame-src "))

    await page.getByRole("region", { name: "Continue with Complete" }).getByRole("button", { name: "Continue to checkout" }).click()

    expect(frameSources).toStrictEqual([`frame-src ${new URL((await checkoutOverlay(page).getAttribute("src")) ?? "").origin}`])
    await payInCheckoutOverlay(page)
    await expect(page).toHaveURL(new RegExp(String.raw`/app\?checkoutId=[\da-f-]{36}&tier=${LICENSE.TIER.COMPLETE}$`, "u"))
    await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
  })
})
