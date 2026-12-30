import { expect, test } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

const POLICY_HEADER = "content-security-policy"
const NONCE = /'nonce-(?<nonce>[\da-f]{32})'/u

for (const path of [ROUTES.HOME, ROUTES.AUTH.SIGN_IN]) {
  test(`on ${path}, a script the edge adds with the header's nonce runs, and one without the nonce is blocked`, async ({
    appPage,
    cspViolations,
    page,
  }) => {
    await page.route(path, async (route) => {
      const response = await route.fetch()
      const nonce = NONCE.exec(response.headers()[POLICY_HEADER] ?? "")?.groups?.["nonce"] ?? ""
      const scripts = `<script nonce="${nonce}">window.__edge = true</script><script>window.__injected = true</script>`
      const html = await response.text()
      await route.fulfill({ body: html.replace("</body>", `${scripts}</body>`), response })
    })

    await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    const ran = await page.evaluate(() => [Reflect.has(globalThis, "__edge"), Reflect.has(globalThis, "__injected")])

    expect(ran).toStrictEqual([true, false])
    await expect.poll(() => cspViolations.length).toBe(1)
    expect(cspViolations.splice(0)).toStrictEqual([expect.stringContaining("script-src")])
  })
}
