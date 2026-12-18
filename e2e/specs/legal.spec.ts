import type { Route } from "@playwright/test"
import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"
import { localizedUrl } from "~/src/lib/seo"
import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import licenceMessages from "~/messages/en-US/pages.legal.licence.json" with { type: "json" }
import privacyMessages from "~/messages/en-US/pages.legal.privacy.json" with { type: "json" }
import refundsMessages from "~/messages/en-US/pages.legal.refunds.json" with { type: "json" }
import termsMessages from "~/messages/en-US/pages.legal.terms.json" with { type: "json" }
import { breadcrumbTrails, nodesOf, structuredDataNodes } from "~/e2e/fixtures/structured-data"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

const TERMS_CHUNK = new RegExp(String.raw`${BUILD_FILES_PATH_PREFIX}_site\._marketing\.terms-[\w-]+\.js$`, "u")

test(`${ROUTES.TERMS} renders its heading before JavaScript runs`, async ({ pageWithoutJavaScript }) => {
  await pageWithoutJavaScript.goto(ROUTES.TERMS)
  await expect(pageWithoutJavaScript.getByRole("heading", { level: 1 })).toBeVisible()
})

test("lets a visitor leave while its route code loads", async ({ appPage, page }) => {
  const chunk = Promise.withResolvers<Route>()
  await page.route(TERMS_CHUNK, (route) => {
    chunk.resolve(route)
  })
  await page.goto(ROUTES.TERMS, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

  await appPage.leaveWhileLoading({ destination: ROUTES.PRIVACY, loading: await chunk.promise })

  await expect(page).toHaveURL(ROUTES.PRIVACY)
  await appPage.waitForAppReady()
})

for (const path of [ROUTES.TERMS, ROUTES.PRIVACY]) {
  test(`${path} renders its legal document`, async ({ appPage, page }) => {
    await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  })
}

for (const [name, path, heading] of [
  ["Terms of Service", ROUTES.TERMS, termsMessages.title],
  ["Privacy Policy", ROUTES.PRIVACY, privacyMessages.title],
] as const) {
  test(`the sign-up consent links ${path}`, async ({ appPage, page }) => {
    await page.goto(ROUTES.AUTH.SIGN_UP, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    await page.getByRole("link", { exact: true, name }).click()

    await expect(page).toHaveURL(path)
    await expect(page.getByRole("heading", { exact: true, level: 1, name: heading })).toBeVisible()
  })
}

const webPageSchema = zod.object({ "@type": zod.literal("WebPage"), url: zod.string() })

for (const [path, { breadcrumb }] of [
  [ROUTES.TERMS, termsMessages],
  [ROUTES.PRIVACY, privacyMessages],
  [ROUTES.REFUNDS, refundsMessages],
  [ROUTES.LICENCE, licenceMessages],
] as const) {
  test(`${path} describes itself in structured data as a web page one step below the home page`, async ({ request }) => {
    const address = (pathname: string): string => localizedUrl({ baseUrl: APP_URL, locale: I18N.DEFAULT_LOCALE, pathname })
    const nodes = structuredDataNodes(await (await request.get(path)).text())

    expect(nodesOf({ nodes, schema: webPageSchema })).toStrictEqual([{ "@type": "WebPage", url: address(path) }])
    expect(breadcrumbTrails(nodes)).toStrictEqual([
      [
        { item: address(ROUTES.HOME), name: APP_NAME },
        { item: address(path), name: breadcrumb },
      ],
    ])
  })
}
