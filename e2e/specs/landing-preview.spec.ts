import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { CONTENT_SECURITY_POLICY, SECURITY_HEADER, SECURITY_HEADERS, SELF_FRAMING } from "~/src/modules/_core/constants/api"

import { LANDING_PREVIEW_MESSAGE } from "~/src/data/page-builder"

import { TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import pagesLandingMessages from "~/messages/pl-PL/pages.landing.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const POLICY_HEADER = SECURITY_HEADER.CONTENT_SECURITY_POLICY.toLowerCase()
const FRAME_OPTIONS_HEADER = SECURITY_HEADER.FRAME_OPTIONS.toLowerCase()
const PREVIEW_LOCALE = "pl-PL"
const DRAFT_TITLE = "Szkic nagłówka"
const UNFRAMED_DOCUMENT = ROUTES.ROBOTS_TXT

test("only the site itself can frame the landing preview, which no sitemap lists", async ({ request }) => {
  const preview = await request.get(ROUTES.PREVIEW.LANDING)
  const home = await request.get(ROUTES.HOME)
  const sitemap = await request.get(ROUTES.SITEMAPS.PAGES)

  expect(preview.headers()[POLICY_HEADER]).toContain(SELF_FRAMING.FRAME_ANCESTORS)
  expect(preview.headers()[FRAME_OPTIONS_HEADER]).toBe(SELF_FRAMING.FRAME_OPTIONS)
  expect(home.headers()[POLICY_HEADER]).toContain(CONTENT_SECURITY_POLICY.FRAME_ANCESTORS)
  expect(home.headers()[FRAME_OPTIONS_HEADER]).toBe(SECURITY_HEADERS[SECURITY_HEADER.FRAME_OPTIONS])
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
          messages: [["pages.landing", { hero: { title: DRAFT_TITLE } }]],
          sections: [{ kind: "gate" }, { kind: "hero" }],
        },
        type: LANDING_PREVIEW_MESSAGE.DRAFT,
      },
      ready: LANDING_PREVIEW_MESSAGE.READY,
      src: localizePathname({ locale: PREVIEW_LOCALE, pathname: ROUTES.PREVIEW.LANDING }),
    },
  )

  const preview = page.frameLocator("iframe").getByRole("main")
  await expect(preview.getByRole("heading", { level: 1 })).toHaveText(DRAFT_TITLE)
  await expect(preview.getByText(pagesLandingMessages.gate.description)).toBeVisible()
  await expect(preview.getByRole("heading", { level: 2 })).toHaveCount(1)
})
