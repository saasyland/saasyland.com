import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { LANDING_PREVIEW } from "~/src/modules/_core/constants/landing-preview"
import { SECURITY } from "~/src/modules/_core/constants/security"

import { TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import pagesLandingMessages from "~/messages/pl-PL/pages.landing.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const POLICY_HEADER = SECURITY.HEADER.CONTENT_SECURITY_POLICY.toLowerCase()
const FRAME_OPTIONS_HEADER = SECURITY.HEADER.FRAME_OPTIONS.toLowerCase()
const PREVIEW_LOCALE = I18N.SUPPORTED_LOCALE.PL_PL
const DRAFT_TITLE = "Szkic nagłówka"
const UNFRAMED_DOCUMENT = ROUTES.ROBOTS_TXT

test("only the site itself can frame the landing preview, which no sitemap lists", async ({ request }) => {
  const preview = await request.get(ROUTES.PREVIEW.LANDING)
  const home = await request.get(ROUTES.HOME)
  const sitemap = await request.get(ROUTES.SITEMAPS.PAGES)

  expect(preview.headers()[POLICY_HEADER]).toContain(SECURITY.SELF_FRAMING.FRAME_ANCESTORS)
  expect(preview.headers()[FRAME_OPTIONS_HEADER]).toBe(SECURITY.SELF_FRAMING.FRAME_OPTIONS)
  expect(home.headers()[POLICY_HEADER]).toContain(SECURITY.CONTENT_SECURITY_POLICY.FRAME_ANCESTORS)
  expect(home.headers()[FRAME_OPTIONS_HEADER]).toBe(SECURITY.HEADERS[SECURITY.HEADER.FRAME_OPTIONS])
  expect(await sitemap.text()).not.toContain(ROUTES.PREVIEW.BASE)
})

test("a customer who opens the landing preview lands in the workspace instead", async ({ authPage, page }) => {
  await authPage.signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(ROUTES.APP.INDEX)

  await page.goto(ROUTES.PREVIEW.LANDING, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

  await expect(page).toHaveURL(ROUTES.APP.INDEX)
})

test("a page of the site frames the landing preview in a language for an admin and shows the draft it posts", async ({
  authPage,
  page,
}) => {
  await authPage.signIn(TEST_ADMIN.email)
  await expect(page).toHaveURL(ROUTES.ADMIN.INDEX)
  await page.goto(UNFRAMED_DOCUMENT)
  await page.evaluate(
    async ({ draft, ready, src }) => {
      const posted = Promise.withResolvers<void>()
      const frame = document.createElement("iframe")
      globalThis.addEventListener("message", (event: MessageEvent<{ type?: string }>) => {
        if (event.source === frame.contentWindow && event.data.type === ready) {
          frame.contentWindow?.postMessage(draft, globalThis.location.origin)
          posted.resolve()
        }
      })
      frame.src = src
      frame.style.width = "1440px"
      frame.style.height = "900px"
      document.body.append(frame)
      await posted.promise
    },
    {
      draft: {
        draft: {
          messages: [{ messages: { hero: { title: DRAFT_TITLE } }, namespace: NAMESPACES.PAGES.LANDING.INDEX }],
          sections: [{ kind: "gate" }, { kind: "hero" }],
        },
        type: LANDING_PREVIEW.MESSAGE.DRAFT,
      },
      ready: LANDING_PREVIEW.MESSAGE.READY,
      src: localizePathname({ locale: PREVIEW_LOCALE, pathname: ROUTES.PREVIEW.LANDING }),
    },
  )

  const preview = page.frameLocator("iframe").getByRole("main")
  await expect(preview.getByRole("heading", { level: 1 })).toHaveText(DRAFT_TITLE)
  await expect(preview.getByText(pagesLandingMessages.gate.description)).toBeVisible()
  await expect(preview.getByRole("heading", { level: 2 })).toHaveCount(1)
})
