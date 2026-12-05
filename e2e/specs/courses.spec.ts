import type { Page } from "@playwright/test"

import { TEST_ACCOUNTS, TEST_PASSWORD } from "../data/accounts"
import { TEST_COURSE, TEST_LESSONS } from "../data/courses"
import { expect, test } from "../fixtures/auth"
import type { AuthPage } from "../pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "../pages/base-page"

const [admin, customer] = TEST_ACCOUNTS
const [preview, account, paid] = TEST_LESSONS

const lessonPath = (slug: string): string => `/courses/${TEST_COURSE.slug}/${slug}`

const useOwnRateLimit = async (page: Page): Promise<void> => {
  await page.setExtraHTTPHeaders({ "CF-Connecting-IP": `2001:db8:${crypto.randomUUID().slice(0, 4)}::` })
}

const signIn = async (authPage: AuthPage, email: string): Promise<void> => {
  await authPage.emailField().fill(email)
  await authPage.passwordField().fill(TEST_PASSWORD)
  await authPage.signInSubmitButton().click()
}

const signedPlaylist = (page: Page) => page.waitForResponse((response) => /\/media\/[\da-z]+\.[\da-f]{64}\/.+\/master\.m3u8$/u.test(response.url()))

test.describe("courses", () => {
  test.beforeEach(async ({ page }) => {
    await useOwnRateLimit(page)
  })

  test("a visitor finds the course and watches its free lesson", async ({ appPage, page }) => {
    await page.goto("/courses", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await page.getByRole("link", { name: new RegExp(TEST_COURSE.title["en-US"], "u") }).click()
    await expect(page).toHaveURL(`/courses/${TEST_COURSE.slug}`)
    await appPage.waitForAppReady()

    const playlist = signedPlaylist(page)
    await page.getByRole("link", { name: "Start the course" }).click()
    await expect(page).toHaveURL(lessonPath(preview.slug))
    expect((await playlist).status()).toBe(200)
    await expect(page.getByRole("heading", { level: 1, name: preview.title["en-US"] })).toBeVisible()
  })

  test("a course card lights under the pointer and under the keyboard focus, and goes dark when both leave", async ({ appPage, page }) => {
    await page.goto("/courses", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const link = page.getByRole("link", { name: new RegExp(TEST_COURSE.title["en-US"], "u") })
    const card = page.getByRole("listitem").filter({ has: link })
    const glow = card.locator(":scope > [aria-hidden]")

    await card.hover()
    await expect(glow).toHaveCSS("opacity", "1")
    const radius = await card.evaluate((item) => getComputedStyle(item).borderTopLeftRadius)
    await expect(glow).toHaveCSS("border-top-left-radius", radius)
    await page.getByRole("heading", { level: 1 }).hover()
    await expect(glow).toHaveCount(0)

    await link.focus()
    await page.keyboard.press("Shift+Tab")
    await expect(glow).toHaveCount(0)
    await page.keyboard.press("Tab")
    await expect(link).toBeFocused()
    await expect(glow).toHaveCSS("opacity", "1")
    await page.keyboard.press("Shift+Tab")
    await expect(glow).toHaveCount(0)
  })

  test("a visitor is invited to create a free account on an account lesson, and one who has an account signs in and comes back to watch it", async ({
    appPage,
    authPage,
    page,
  }) => {
    await page.goto(lessonPath(account.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading", { name: "Create a free account to watch" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Create a free account" })).toHaveAttribute(
      "href",
      `/auth/sign-up?redirect=${encodeURIComponent(lessonPath(account.slug))}`,
    )
    await page.getByText("Already have an account?").getByRole("link", { name: "Sign in" }).click()
    await expect(page).toHaveURL(`/auth/sign-in?redirect=${encodeURIComponent(lessonPath(account.slug))}`)
    await authPage.waitForAppReady()

    const playlist = signedPlaylist(page)
    await signIn(authPage, customer.email)
    await expect(page).toHaveURL(lessonPath(account.slug))
    expect((await playlist).status()).toBe(200)
  })

  test("an administrator can watch every lesson", async ({ authPage, page }) => {
    await authPage.gotoSignIn()
    await signIn(authPage, admin.email)
    await expect(page).toHaveURL("/admin")

    const playlist = signedPlaylist(page)
    await page.goto(lessonPath(paid.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    expect((await playlist).status()).toBe(200)
    await expect(page.getByRole("button", { name: "Mark as complete" })).toBeVisible()
  })
})
