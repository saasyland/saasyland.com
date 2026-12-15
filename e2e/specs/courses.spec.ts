import type { Locator, Page } from "@playwright/test"

import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_COURSE, TEST_LESSONS } from "~/e2e/data/courses"
import { expect, test } from "~/e2e/fixtures/auth"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import type { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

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

const SERVER_FUNCTIONS = `**${SERVER_FUNCTION_PATH}**`

const openWithServerFunctionsHeld = async (page: Page, link: Locator, lessonFunctionId: string): Promise<() => void> => {
  const preloaded = page.waitForResponse((response) => response.url().includes(lessonFunctionId))
  await link.hover()
  await preloaded
  const held = Promise.withResolvers<void>()
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held.promise
    await route.continue()
  })
  await link.click()
  return held.resolve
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

  test("a lesson the pointer rests on, in the curriculum or as the next lesson, opens with its player while every server function is held", async ({
    appPage,
    page,
  }) => {
    const [lessonFunction, playbackFunction] = await Promise.all([builtServerFunction("getLesson"), builtServerFunction("getLessonPlayback")])
    const playbackCalls: string[] = []
    page.on("request", (request) => {
      if (request.url().includes(playbackFunction.id)) {
        playbackCalls.push(request.url())
      }
    })
    await page.goto(`/courses/${TEST_COURSE.slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    const releaseLesson = await openWithServerFunctionsHeld(
      page,
      page.getByRole("main").getByRole("link", { name: new RegExp(preview.title["en-US"], "u") }),
      lessonFunction.id,
    )
    await expect(page.getByRole("heading", { level: 1, name: preview.title["en-US"] })).toBeVisible()
    await expect(page.locator("video")).toHaveCount(1)
    await expect(page.locator("[aria-busy=true], .aspect-video[data-slot=skeleton]")).toHaveCount(0)
    releaseLesson()
    await page.unrouteAll({ behavior: "wait" })

    const releaseNext = await openWithServerFunctionsHeld(page, page.getByRole("link", { name: new RegExp(`^Next lesson`, "u") }), lessonFunction.id)
    await expect(page.getByRole("heading", { level: 1, name: account.title["en-US"] })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Create a free account to watch" })).toBeVisible()
    releaseNext()
    expect(playbackCalls).toStrictEqual([])
  })

  test("the transcript holds its place while its lines load, so nothing under the player moves", async ({ appPage, browserName, page }) => {
    test.skip(browserName !== "chromium", "Layout shift entries are a Chromium API")
    await page.addInitScript(() => {
      const shifted: Node[] = []
      Reflect.set(window, "__shifted", shifted)
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          for (const source of Reflect.get(entry, "sources") ?? []) {
            shifted.push(Reflect.get(source, "node"))
          }
        }
      }).observe({ buffered: true, type: "layout-shift" })
    })
    const captions = Promise.withResolvers<void>()
    await page.route("**/captions/*.vtt", async (route) => {
      await captions.promise
      await route.continue()
    })

    await page.goto(lessonPath(preview.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const transcript = page.getByRole("region", { name: "Transcript" })
    await expect(transcript).toHaveAttribute("aria-busy", "true")
    captions.resolve()
    await expect(transcript.getByRole("listitem").first()).toBeVisible()
    await expect(transcript).not.toHaveAttribute("aria-busy")
    const moved = await page.evaluate(() =>
      Reflect.get(window, "__shifted")
        .map((node: Node) => (node instanceof Element ? node : node.parentElement))
        .filter((element: Element | null) => element?.closest("article"))
        .map((element: Element) => element.outerHTML.slice(0, 120)),
    )

    expect(moved).toStrictEqual([])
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
    await page.setExtraHTTPHeaders({ "CF-Connecting-IP": `2001:db8:${crypto.randomUUID().slice(0, 4)}::` })
    await authPage.gotoSignIn()
    await signIn(authPage, admin.email)
    await authPage.completeTwoFactor()
    await expect(page).toHaveURL("/admin")

    const playlist = signedPlaylist(page)
    await page.goto(lessonPath(paid.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    expect((await playlist).status()).toBe(200)
    await expect(page.getByRole("button", { name: "Mark as complete" })).toBeVisible()
  })
})
