import { globSync } from "node:fs"
import { basename } from "node:path"

import type { Page } from "@playwright/test"

import pagesBlog from "~/messages/en-US/pages.blog.json" with { type: "json" }
import { BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"
import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import { expect, test } from "~/e2e/fixtures/test"
import { PHONE_VIEWPORT } from "~/e2e/data/viewports"

const SLUG = basename(globSync("content/blog/*.en-US.mdx").toSorted()[0] ?? "", ".en-US.mdx")
const POST = `${ROUTES.BLOG.INDEX}/${SLUG}`
const ARTICLE_MODULE = new RegExp(`${BUILD_FILES_PATH_PREFIX}${SLUG}\\.en-US-[\\w-]+\\.js$`, "u")
const ARTICLE = ".typeset-article"
const SERVER_ARTICLE = "__serverArticle"
const CANONICAL = `${APP_URL}${POST}`
const { share } = pagesBlog.post
const NETWORKS = [share.targets.x, share.targets.linkedin, share.targets.bluesky, share.targets.hackerNews, share.targets.reddit]
const SHARE_LISTS = 2
const UNDER_THE_TITLE = 0
const END_OF_ARTICLE = SHARE_LISTS - 1
const TRACKING_PARAMETER = /utm_|fbclid|gclid/u

const stubNativeShare = (): void => {
  Object.defineProperty(navigator, "share", {
    configurable: true,
    value: (data: ShareData) => {
      document.documentElement.dataset["shared"] = JSON.stringify(data)
      return Promise.resolve()
    },
  })
}

const keepServerArticle = ({ key, selector }: { readonly key: string; readonly selector: string }): void => {
  document.addEventListener("DOMContentLoaded", () => {
    Reflect.set(window, key, document.querySelector(selector))
  })
}

const removeNativeShare = (): void => {
  Reflect.deleteProperty(Navigator.prototype, "share")
}

const shareListPlacement = async ({ list, page }: { readonly list: number; readonly page: Page }) => {
  const [box, title] = await Promise.all([
    page.getByRole("list", { name: share.label }).nth(list).boundingBox(),
    page.getByRole("heading", { level: 1 }).boundingBox(),
  ])

  return { height: box?.height, left: box?.x, top: (box?.y ?? 0) - (title?.y ?? 0), width: box?.width }
}

test("shares the post's canonical URL on every network from under the title and from the end of the article", async ({ appPage, page }) => {
  await page.goto(POST)
  await appPage.waitForAppReady()
  await expect(page.getByRole("list", { name: share.label })).toHaveCount(SHARE_LISTS)

  for (const name of NETWORKS) {
    const links = page.getByRole("link", { name })
    await expect(links).toHaveCount(SHARE_LISTS)
    for (const link of await links.all()) {
      const href = (await link.getAttribute("href")) ?? ""
      await expect(link).toHaveAttribute("target", "_blank")
      await expect(link).toHaveAttribute("rel", "noopener noreferrer")
      expect(decodeURIComponent(href)).toContain(CANONICAL)
      expect(href).not.toMatch(TRACKING_PARAMETER)
    }
  }

  const email = page.getByRole("link", { name: share.targets.email }).first()
  expect(decodeURIComponent((await email.getAttribute("href")) ?? "")).toContain(CANONICAL)
  await expect(email).not.toHaveAttribute("target")
})

test("copies the canonical URL and confirms it on screen", async ({ appPage, page, readClipboard }) => {
  await page.goto(POST)
  await appPage.waitForAppReady()
  const copy = page.getByRole("button", { name: share.copy }).first()
  await appPage.waitForHydration(copy)
  await copy.click()

  await expect(page.getByText(share.copied)).toBeVisible()
  expect(await readClipboard()).toBe(CANONICAL)
})

test("copies the canonical URL when pressed before the browser has loaded the article, and keeps the article the server rendered", async ({
  appPage,
  page,
  readClipboard,
}) => {
  const articleLoads = Promise.withResolvers<void>()
  const requests: string[] = []
  await page.route(ARTICLE_MODULE, async (route) => {
    requests.push(route.request().url())
    await articleLoads.promise
    await route.continue()
  })
  await page.addInitScript(keepServerArticle, { key: SERVER_ARTICLE, selector: ARTICLE })
  await page.goto(POST)
  await appPage.waitForAppReady()
  await expect.poll(() => requests.length).toBeGreaterThan(0)
  const copy = page.getByRole("button", { name: share.copy }).first()
  await appPage.waitForHydration(copy)
  await copy.click()
  articleLoads.resolve()

  await expect(page.getByText(share.copied)).toBeVisible()
  expect(await readClipboard()).toBe(CANONICAL)
  const keptServerArticle = await page.evaluate(
    ({ key, selector }) => Reflect.get(window, key) === document.querySelector(selector),
    { key: SERVER_ARTICLE, selector: ARTICLE },
  )
  expect(keptServerArticle).toBe(true)
})

test("hands the post to the system share sheet where the browser has one", async ({ appPage, page }) => {
  await page.addInitScript(stubNativeShare)
  await page.goto(POST)
  await appPage.waitForAppReady()
  await page.getByRole("button", { name: share.native }).first().click()

  await expect(page.locator("html")).toHaveAttribute("data-shared", JSON.stringify({ title: await page.locator("h1").innerText(), url: CANONICAL }))
})

test("hides the system share button where the browser has no share sheet", async ({ appPage, page }) => {
  await page.addInitScript(removeNativeShare)
  await page.goto(POST)
  await appPage.waitForAppReady()

  await expect(page.getByRole("button", { name: share.copy }).first()).toBeVisible()
  await expect(page.getByRole("button", { name: share.native }).first()).toBeHidden()
})

test("keeps the share controls on a phone in place and on screen when the system share button appears", async ({
  appPage,
  page,
  pageWithoutJavaScript,
}) => {
  await page.setViewportSize(PHONE_VIEWPORT)
  await pageWithoutJavaScript.setViewportSize(PHONE_VIEWPORT)
  await page.addInitScript(stubNativeShare)
  await pageWithoutJavaScript.goto(POST)
  await page.goto(POST)
  await appPage.waitForAppReady()
  await expect(page.getByRole("button", { name: share.native }).first()).toBeVisible()

  expect(await shareListPlacement({ page, list: UNDER_THE_TITLE })).toStrictEqual(await shareListPlacement({ page: pageWithoutJavaScript, list: UNDER_THE_TITLE }))
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE_VIEWPORT.width)
  const nativeShare = page.getByRole("button", { name: share.native }).first()
  await nativeShare.scrollIntoViewIfNeeded()
  await expect(nativeShare).toBeInViewport()
})

test("keeps the end of the article where the server rendered it once the post hydrates, so a press there lands on what the reader aimed at", async ({
  appPage,
  page,
  pageWithoutJavaScript,
}) => {
  await page.addInitScript(stubNativeShare)
  await pageWithoutJavaScript.goto(POST)
  await page.goto(POST)
  await appPage.waitForAppReady()
  await expect(page.getByRole("button", { name: share.native }).nth(END_OF_ARTICLE)).toBeVisible()

  expect(await shareListPlacement({ page, list: END_OF_ARTICLE })).toStrictEqual(await shareListPlacement({ page: pageWithoutJavaScript, list: END_OF_ARTICLE }))
})

test("shares by link without JavaScript", async ({ pageWithoutJavaScript }) => {
  await pageWithoutJavaScript.goto(POST)

  for (const name of [...NETWORKS, share.targets.email]) {
    const href = await pageWithoutJavaScript.getByRole("link", { name }).first().getAttribute("href")
    expect(decodeURIComponent(href ?? "")).toContain(CANONICAL)
  }
  await expect(pageWithoutJavaScript.getByRole("button", { name: share.native }).first()).toBeHidden()
})

test("links every section of the post to itself, from its words and from its copy link", async ({ pageWithoutJavaScript }) => {
  await pageWithoutJavaScript.goto(POST)
  const heading = pageWithoutJavaScript.locator("article h2[id]").first()
  const id = (await heading.getAttribute("id")) ?? ""

  await expect(heading.locator(`a[href="#${id}"]:not([data-heading-link])`)).toHaveText((await heading.textContent()) ?? "")
  await expect(heading.locator(`a[href="#${id}"][data-heading-link]`)).toHaveCount(1)
})
