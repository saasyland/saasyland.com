import { readFileSync } from "node:fs"

import type { Page } from "@playwright/test"

import englishChangelogLinks from "~/messages/en-US/components.custom.changelog-links.json" with { type: "json" }
import englishChangelogPage from "~/messages/en-US/components.custom.changelog-page.json" with { type: "json" }
import englishChangelogPager from "~/messages/en-US/components.custom.changelog-pager.json" with { type: "json" }
import englishFumadocs from "~/messages/en-US/fumadocs.json" with { type: "json" }
import englishChangelogPages from "~/messages/en-US/pages.changelog.json" with { type: "json" }
import polishFumadocs from "~/messages/pl-PL/fumadocs.json" with { type: "json" }
import { CHANGELOG_DAYS_PER_PAGE, CHANGELOG_FIRST_PAGE } from "~/src/data/changelog"
import { BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { entryItems, originOf, readChangelog } from "~/src/lib/changelog"
import { CHANGELOG_DATE_FORMAT, CHANGELOG_DIRECTORY, ENTRY_ORIGIN } from "~/src/integrations/fumadocs/fumadocs.constants"
import { DOCS_CONTENT_ID } from "~/src/presentation/theme/layout"
import ukrainianFumadocs from "~/messages/uk-UA/fumadocs.json" with { type: "json" }
import { changelogDateName, changelogPageCount, changelogPageDays, changelogPageOf, changelogPagePath } from "~/src/lib/changelog-page"
import { APP_GITHUB_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL, turnOnDataSaver } from "~/e2e/pages/base-page"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"

const titleOf = (file: string) => /^title: "(?<title>.+)"$/mu.exec(readFileSync(file, "utf8"))?.groups?.["title"]

const INSTALLATION_TITLE = titleOf("content/docs/getting-started/installation.en-US.mdx")
const DOCS_TITLE = titleOf("content/docs/index.en-US.mdx")
const ENGLISH_MDX_CHUNK = new RegExp(String.raw`${BUILD_FILES_PATH_PREFIX}[\w.-]+\.en-US-[\w-]+\.js$`, "u")
const ENGLISH_DOCS_INDEX_CHUNK = new RegExp(String.raw`${BUILD_FILES_PATH_PREFIX}docs-index-en-US-[\w-]+\.js$`, "u")
const SEARCH_INDEX = new RegExp(String.raw`^${BUILD_FILES_PATH_PREFIX}search-index-(?<locale>[a-zA-Z-]+)-[\da-f]+\.json$`, "u")
const SEARCH_OPEN_TIMEOUT_MS = 2000
const STATIC_FILE = new RegExp(`^(?:${BUILD_FILES_PATH_PREFIX}|/fonts/|/images/)`, "u")
const GETTING_STARTED_PATH = `${ROUTES.DOCS.INDEX}/getting-started`
const INSTALLATION_PATH = `${GETTING_STARTED_PATH}/installation`
const GUIDE_PATH = `${ROUTES.DOCS.INDEX}/guides/add-a-feature`
const GUIDE_STEPS = /^## \d+\. /gmu
const INSTALLATION_CHUNK = "/installation.en-US-"
const PAGER = `#${DOCS_CONTENT_ID} > :last-child a`
const PHONE_CONTENTS = `#${DOCS_CONTENT_ID} details`
const HEADING_COPY_LINKS = `#${DOCS_CONTENT_ID} h2 > [data-heading-link]`
const PHONE_VIEWPORT = { height: 844, width: 390 }
const CLIENT_SCRIPT = new RegExp(String.raw`${BUILD_FILES_PATH_PREFIX}[\w.-]+\.js$`, "u")
const CHANGELOG_PATH = ROUTES.DOCS.PROJECT.CHANGELOG.INDEX
const ENGLISH_ENTRY = ".en-US.mdx"
const SHORT_COMMIT_LENGTH = 7
const SECTION_HEADINGS = `#${DOCS_CONTENT_ID} h2`
const TABLE_OF_CONTENTS_LINKS = "#nd-toc a"
const UNRELEASED_ID = "unreleased"
const DAY_HEADINGS = `#${DOCS_CONTENT_ID} h2:not([id="${UNRELEASED_ID}"])`
const MONTH_LENGTH = "YYYY-MM".length

const changelogDayLabel = (date: string): string =>
  changelogDateName({ date, format: CHANGELOG_DATE_FORMAT.DAY_OF_MONTH, locale: I18N.DEFAULT_LOCALE })

const allDaysLinks = (dates: readonly string[]): string[] =>
  dates.flatMap((date, index) => {
    const holder = changelogPageOf(index)
    const anchor = (id: string): string => (holder === CHANGELOG_FIRST_PAGE ? `#${id}` : `${changelogPagePath(holder)}#${id}`)
    const month = date.slice(0, MONTH_LENGTH)

    return month === dates[index - 1]?.slice(0, MONTH_LENGTH) ? [anchor(date)] : [anchor(month), anchor(date)]
  })

const ENTRY_LINKS = `#${DOCS_CONTENT_ID} a[href^="${APP_GITHUB_URL}/pull/"], #${DOCS_CONTENT_ID} a[href^="${APP_GITHUB_URL}/commit/"]`

const dayEntryLinks = (date: string): string =>
  `#${DOCS_CONTENT_ID} h2[id="${date}"] + ul > li > :is(a[href^="${APP_GITHUB_URL}/pull/"], a[href^="${APP_GITHUB_URL}/commit/"])`

interface EntryLink {
  readonly href: string
  readonly name: string
}

const entryLinkOf = (key: string): EntryLink => {
  if (originOf(key) === ENTRY_ORIGIN.PULL_REQUEST) {
    return { href: `${APP_GITHUB_URL}/pull/${key}`, name: englishChangelogLinks.pullRequest.replace("{number}", key) }
  }

  return { href: `${APP_GITHUB_URL}/commit/${key}`, name: englishChangelogLinks.commit.replace("{commit}", key.slice(0, SHORT_COMMIT_LENGTH)) }
}

const byHref = (first: EntryLink, second: EntryLink): number => first.href.localeCompare(second.href)

const releaseHrefOf = (release: string): string => `${APP_GITHUB_URL}/releases/tag/${release}`

const byEntry = (first: { entry: string }, second: { entry: string }): number => first.entry.localeCompare(second.entry)

const bulletsOf = (key: string): number => entryItems(readFileSync(`${CHANGELOG_DIRECTORY}/${key}${ENGLISH_ENTRY}`, "utf8")).length

const perBullet = <Item>({ item, key }: { readonly item: Item; readonly key: string }): Item[] => Array.from({ length: bulletsOf(key) }, () => item)

const changelogPageNumbers = (pages: number): number[] => Array.from({ length: pages }, (_, index) => CHANGELOG_FIRST_PAGE + index)

interface ServedChangelogPage {
  readonly days: string[]
  readonly links: Readonly<Record<string, { entry: string; release: string }[]>>
  readonly pager: { current: string[]; newer: number; older: number }
}

const servedChangelogPage = async ({
  dates,
  html,
  page,
}: {
  readonly dates: readonly string[]
  readonly html: string
  readonly page: Page
}): Promise<ServedChangelogPage> =>
  page.evaluate(
    ({ dayHeadings, entryLinks, pager, source }) => {
      const parsed = new DOMParser().parseFromString(source, "text/html")
      const links = (selector: string) =>
        Array.from(parsed.querySelectorAll(selector), (anchor) => ({
          entry: anchor.getAttribute("href") ?? "",
          release: anchor.nextElementSibling?.getAttribute("href") ?? "",
        }))
      const pagerLinks = (selector: string) => parsed.querySelectorAll(`nav[aria-label="${pager.label}"] a[href]${selector}`)

      return {
        days: Array.from(parsed.querySelectorAll(dayHeadings), ({ id }) => id),
        links: Object.fromEntries(entryLinks.map(({ date, selector }) => [date, links(selector)])),
        pager: {
          current: Array.from(pagerLinks('[aria-current="page"]'), (link) => link.getAttribute("aria-label") ?? ""),
          newer: pagerLinks(`[aria-label="${pager.newer}"]`).length,
          older: pagerLinks(`[aria-label="${pager.older}"]`).length,
        },
      }
    },
    {
      dayHeadings: DAY_HEADINGS,
      entryLinks: dates.map((date) => ({ date, selector: dayEntryLinks(date) })),
      pager: englishChangelogPager,
      source: html,
    },
  )

test("documentation loads MDX and follows a sidebar link through the router before the page's MDX has loaded", async ({ appPage, page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  const mdx = Promise.withResolvers<void>()
  await page.route(ENGLISH_MDX_CHUNK, async (route) => {
    await mdx.promise
    await route.continue()
  })
  await page.goto("/docs/getting-started")
  await appPage.waitForAppReady()
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await page.evaluate(() => (document.documentElement.dataset["docsNavigation"] = "same-document"))
  await page.locator('a[href="/docs/getting-started/installation"]').first().click()
  mdx.resolve()
  await expect(page).toHaveURL(/\/docs\/getting-started\/installation$/u)
  expect(INSTALLATION_TITLE).toBeDefined()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(INSTALLATION_TITLE ?? "")
  await expect(page.locator("html")).toHaveAttribute("data-docs-navigation", "same-document")
  expect(errors).toEqual([])
})

test("the docs' steps follow each other without a gap, also a step whose source wraps onto several lines", async ({ appPage, page }) => {
  await page.goto(GETTING_STARTED_PATH, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const steps = page.locator(".fd-step")
  await expect(steps.locator(":scope > p")).not.toHaveCount(0)

  const gaps = await steps.evaluateAll((items) =>
    items.slice(1).map((step, index) => Math.round(step.getBoundingClientRect().top - (items[index]?.getBoundingClientRect().bottom ?? 0))),
  )
  expect(gaps).toStrictEqual(gaps.map(() => 0))
})

test("a guide's numbered headings are its steps, in order, each one an anchor that its table of contents links", async ({ pageWithoutJavaScript }) => {
  await pageWithoutJavaScript.goto(GUIDE_PATH)
  const headings = pageWithoutJavaScript.locator(`#${DOCS_CONTENT_ID} .fd-steps > .fd-step > h2:first-child`)
  const numbered = readFileSync("content/docs/guides/add-a-feature.en-US.mdx", "utf8").match(GUIDE_STEPS) ?? []

  await expect(headings).toHaveCount(numbered.length)
  const ids = await headings.evaluateAll((elements) => elements.map((element) => `#${element.id}`))
  const links = await pageWithoutJavaScript
    .locator(TABLE_OF_CONTENTS_LINKS)
    .evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href") ?? ""))
  expect(links).toStrictEqual(expect.arrayContaining(ids))
  expect(await headings.evaluateAll((elements) => elements.map((element) => element.dataset["fdStep"]))).toStrictEqual(
    numbered.map((_, index) => String(index + 1)),
  )
})

test("a heading's copy link leads to its heading with JavaScript turned off", async ({ pageWithoutJavaScript }) => {
  await pageWithoutJavaScript.goto(INSTALLATION_PATH)
  const link = pageWithoutJavaScript.locator(HEADING_COPY_LINKS).last()
  const anchor = (await link.getAttribute("href")) ?? ""

  await link.click()
  await expect(pageWithoutJavaScript).toHaveURL(`${INSTALLATION_PATH}${anchor}`)
  await expect(pageWithoutJavaScript.locator(`[id="${anchor.slice(1)}"]`)).toBeInViewport()
})

test("a heading's copy link copies the heading's address once the page has hydrated, and stays on the page", async ({
  appPage,
  baseURL,
  page,
  readClipboard,
}) => {
  await page.goto(INSTALLATION_PATH, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const link = page.locator(HEADING_COPY_LINKS).first()
  await appPage.waitForHydration(link)
  const anchor = (await link.getAttribute("href")) ?? ""

  await link.click()
  await expect(link).toHaveAccessibleName(englishFumadocs.copy.linkCopied)
  expect(await readClipboard()).toBe(`${baseURL ?? ""}${INSTALLATION_PATH}${anchor}`)
  await expect(page).toHaveURL(new RegExp(`${INSTALLATION_PATH}$`, "u"))
})

test("a blog post's FAQ opens an answer with JavaScript turned off, one answer at a time, with no height animation", async ({
  pageWithoutJavaScript,
}) => {
  await pageWithoutJavaScript.goto(`${ROUTES.BLOG.INDEX}/agents-md-for-a-real-saas`)
  const answers = pageWithoutJavaScript.locator("details[data-accordion-value]")

  await answers.nth(0).locator(":scope > summary").click()
  await expect(answers.nth(0)).toHaveAttribute("open", "")
  await expect(answers.nth(0).locator(":scope > div")).toBeVisible()
  await answers.nth(1).locator(":scope > summary").click()
  await expect(answers.nth(1)).toHaveAttribute("open", "")
  await expect(answers.nth(0)).not.toHaveAttribute("open")
  await expect(answers.nth(1).locator(":scope > div")).not.toHaveCSS("transition-property", /height/u)
})

test("a docs page links its Markdown file and its Open menu opens ChatGPT or Claude with JavaScript turned off, in controls that fit a small phone", async ({
  pageWithoutJavaScript,
}) => {
  const path = `/uk-UA${INSTALLATION_PATH}`
  await pageWithoutJavaScript.setViewportSize(SMALL_PHONE_VIEWPORT)
  await pageWithoutJavaScript.goto(path)
  const markdown = pageWithoutJavaScript.getByRole("link", { name: ukrainianFumadocs.page.viewAsMarkdown })
  const claude = pageWithoutJavaScript.getByRole("link", { name: ukrainianFumadocs.page.openInClaude })

  await expect(markdown).toHaveAttribute("href", `${path}.md`)
  await expect(claude).toBeHidden()
  await pageWithoutJavaScript.getByRole("button", { exact: true, name: ukrainianFumadocs.page.open }).click()
  await expect(claude).toBeInViewport({ ratio: 1 })
  expect(new URL((await claude.getAttribute("href")) ?? "").searchParams.get("q")).toContain(`${path}.md`)
  await expect(pageWithoutJavaScript.getByRole("link", { name: ukrainianFumadocs.page.openInChatGpt })).toHaveAttribute("target", "_blank")
  expect(await pageWithoutJavaScript.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

test.describe("the table of contents at the top of a docs page on a phone", () => {
  test("opens with JavaScript turned off, and its links lead to their headings", async ({ pageWithoutJavaScript }) => {
    await pageWithoutJavaScript.setViewportSize(PHONE_VIEWPORT)
    await pageWithoutJavaScript.goto(INSTALLATION_PATH)
    const contents = pageWithoutJavaScript.locator(PHONE_CONTENTS).first()
    await contents.locator("summary").click()
    await expect(contents).toHaveAttribute("open", "")
    const link = contents.getByRole("link").first()
    const anchor = (await link.getAttribute("href")) ?? ""
    await link.click()
    await expect(pageWithoutJavaScript).toHaveURL(`${INSTALLATION_PATH}${anchor}`)
    await expect(pageWithoutJavaScript.locator(`[id="${anchor.slice(1)}"]`)).toBeInViewport()
  })

  test("opens on a tap before the page has hydrated, stays open once it has, and starts closed on the next page", async ({
    appPage,
    page,
  }) => {
    const scripts = Promise.withResolvers<void>()
    await page.route(CLIENT_SCRIPT, async (route) => {
      await scripts.promise
      await route.continue()
    })
    await page.setViewportSize(PHONE_VIEWPORT)
    await page.goto(INSTALLATION_PATH, { waitUntil: "commit" })
    const contents = page.locator(PHONE_CONTENTS).first()
    await contents.locator("summary").click()
    await expect(contents).toHaveAttribute("open", "")

    scripts.resolve()
    await appPage.waitForAppReady()
    await appPage.waitForHydration(contents)

    await expect(contents).toHaveAttribute("open", "")
    await contents.locator("summary").click()
    await expect(contents).not.toHaveAttribute("open")

    await contents.locator("summary").click()
    const next = page.locator(PAGER).last()
    const nextPath = new URL((await next.getAttribute("href")) ?? "", page.url()).pathname
    await next.click()
    await expect(page).toHaveURL(nextPath)
    const nextContents = page.locator(PHONE_CONTENTS).first()
    await expect(nextContents).toBeVisible()
    await expect(nextContents).not.toHaveAttribute("open")
  })
})

test("Polish documentation retains its locale during navigation", async ({ appPage, page }) => {
  await page.goto("/pl-PL/docs/getting-started")
  await appPage.waitForAppReady()
  await expect(page.locator("html")).toHaveAttribute("lang", "pl-PL")
  await page.locator('a[href="/pl-PL/docs/getting-started/installation"]').first().click()
  await expect(page).toHaveURL(/\/pl-PL\/docs\/getting-started\/installation$/u)
  await expect(page.locator("html")).toHaveAttribute("lang", "pl-PL")
})

test("the changelog lists its newest days under their dates, newest first, a fixed number to a page, every bullet ending with a link to its pull request or commit named for screen readers, and lists every day by month beside them", async ({
  appPage,
  page,
}) => {
  const { days, unreleased } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const newest = changelogPageDays({ days, page: CHANGELOG_FIRST_PAGE })
  const shown = [...unreleased, ...newest.flatMap(({ entries }) => entries)]
  const headings = [...(unreleased.length === 0 ? [] : [UNRELEASED_ID]), ...newest.map(({ date }) => date)]
  await page.goto(CHANGELOG_PATH)
  await appPage.waitForAppReady()
  const found = await page
    .locator(ENTRY_LINKS)
    .evaluateAll((anchors) => anchors.map((anchor) => ({ href: anchor.getAttribute("href") ?? "", name: anchor.getAttribute("aria-label") ?? "" })))
  expect(newest).toHaveLength(Math.min(days.length, CHANGELOG_DAYS_PER_PAGE))
  expect(found.toSorted(byHref)).toStrictEqual(shown.flatMap(({ key }) => perBullet({ key, item: entryLinkOf(key) })).toSorted(byHref))
  expect(await page.locator(SECTION_HEADINGS).evaluateAll((sections) => sections.map(({ id }) => id))).toStrictEqual(headings)
  const allDays = allDaysLinks(days.map(({ date }) => date))
  await expect(page.getByRole("navigation", { exact: true, name: englishChangelogPage.allDays })).toBeVisible()
  expect(await page.locator(TABLE_OF_CONTENTS_LINKS).evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href")))).toStrictEqual(allDays)
})

test("every day in the first page's list of all days opens the changelog page that holds it, at that day", async ({ appPage, page }) => {
  test.slow()
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const dates = days.map(({ date }) => date)
  await page.goto(CHANGELOG_PATH)
  await appPage.waitForAppReady()
  const links = await page.locator(TABLE_OF_CONTENTS_LINKS).evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href") ?? ""))
  expect(links).toHaveLength(allDaysLinks(dates).length)
  for (const [index, date] of dates.entries()) {
    const holder = changelogPagePath(changelogPageOf(index))
    const link = links.find((href) => href.endsWith(`#${date}`)) ?? ""
    await page.goto(new URL(link, new URL(CHANGELOG_PATH, page.url())).href)
    await appPage.waitForAppReady()
    await expect(page, date).toHaveURL(`${holder}#${date}`)
    await expect(page.locator(`#${DOCS_CONTENT_ID} h2[id="${date}"]`), date).toBeInViewport()
  }
})

test("on a phone, every page of the changelog lists every day in the dropdown at its top", async ({ page }) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const dates = days.map(({ date }) => date)
  await page.setViewportSize(PHONE_VIEWPORT)
  await page.goto(changelogPagePath(CHANGELOG_FIRST_PAGE + 1))
  const dropdown = page.locator(PHONE_CONTENTS).first()
  const summary = dropdown.locator("summary")
  await expect(summary).toHaveText(englishChangelogPage.allDays)
  await summary.click()
  await expect(dropdown).toHaveAttribute("open", "")
  await expect(dropdown.getByRole("link", { exact: true, name: changelogDayLabel(dates[0] ?? "") })).toBeVisible()
  expect(await dropdown.getByRole("link").count()).toBe(allDaysLinks(dates).length)
})

test("every page of the changelog lists its own days, links every bullet to its pull request or commit and to the first release that shipped it, and leads to the pages around it", async ({
  page,
}) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const pages = changelogPageCount(days.length)
  expect(pages).toBeGreaterThan(CHANGELOG_FIRST_PAGE)
  expect(days.at(-1)?.entries.every(({ release }) => release === undefined)).toBe(true)
  expect(days.some(({ entries }) => entries.some(({ key }) => originOf(key) === ENTRY_ORIGIN.COMMIT))).toBe(true)
  for (const number of changelogPageNumbers(pages)) {
    const path = changelogPagePath(number)
    const response = await page.request.get(path)
    expect(response.status(), path).toBe(HTTP_STATUS.OK)
    const shown = changelogPageDays({ days, page: number })
    const served = await servedChangelogPage({ dates: shown.map(({ date }) => date), html: await response.text(), page })
    expect(served.days, path).toStrictEqual(shown.map(({ date }) => date))
    for (const { date, entries } of shown) {
      const expected = entries.flatMap(({ key, release }) =>
        perBullet({ key, item: { entry: entryLinkOf(key).href, release: release === undefined ? "" : releaseHrefOf(release) } }),
      )
      expect((served.links[date] ?? []).toSorted(byEntry), date).toStrictEqual(expected.toSorted(byEntry))
    }
    expect(served.pager, path).toStrictEqual({
      current: [englishChangelogPager.page.replace("{page, number}", String(number))],
      newer: number > CHANGELOG_FIRST_PAGE ? 1 : 0,
      older: number < pages ? 1 : 0,
    })
  }
})

test("the changelog pager marks the page it is on and leads to the newer and older pages, on the first, a middle and the last page", async ({
  appPage,
  page,
}) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const pages = changelogPageCount(days.length)
  expect(pages).toBeGreaterThan(CHANGELOG_FIRST_PAGE)
  for (const number of new Set([CHANGELOG_FIRST_PAGE, Math.ceil((CHANGELOG_FIRST_PAGE + pages) / 2), pages])) {
    await page.goto(changelogPagePath(number))
    await appPage.waitForAppReady()
    const pager = page.getByRole("navigation", { name: englishChangelogPager.label })
    await expect(pager.getByRole("link", { exact: true, name: englishChangelogPager.page.replace("{page, number}", String(number)) })).toHaveAttribute(
      "aria-current",
      "page",
    )
    await expect(pager.getByRole("link", { exact: true, name: englishChangelogPager.newer })).toHaveCount(number > CHANGELOG_FIRST_PAGE ? 1 : 0)
    await expect(pager.getByRole("link", { exact: true, name: englishChangelogPager.older })).toHaveCount(number < pages ? 1 : 0)
  }
  await page.goto(CHANGELOG_PATH)
  await appPage.waitForAppReady()
  await page.getByRole("navigation", { name: englishChangelogPager.label }).getByRole("link", { exact: true, name: englishChangelogPager.older }).click()
  await expect(page).toHaveURL(changelogPagePath(CHANGELOG_FIRST_PAGE + 1))
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(englishChangelogPages.metadata.title.replace("{page, number}", String(CHANGELOG_FIRST_PAGE + 1)))
})

test("a link to a day of the changelog, or to the page each day had, opens the changelog page that holds that day at that day", async ({
  appPage,
  page,
}) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const date = days.at(-1)?.date ?? ""
  const holder = changelogPagePath(changelogPageOf(days.length - 1))
  const dayPage = await page.request.get(`${CHANGELOG_PATH}/${date}`, { maxRedirects: 0 })
  expect(dayPage.status()).toBe(HTTP_STATUS.MOVED_PERMANENTLY)
  expect(dayPage.headers()["location"]).toBe(`${holder}#${date}`)
  for (const link of [`${holder}#${date}`, `${CHANGELOG_PATH}/${date}`]) {
    await page.goto(link)
    await appPage.waitForAppReady()
    await expect(page).toHaveURL(`${holder}#${date}`)
    await expect(page.locator(`#${DOCS_CONTENT_ID} h2[id="${date}"]`)).toBeInViewport()
  }
})

test("the changelog answers a page or a day it does not have as not found", async ({ page }) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  for (const path of [
    changelogPagePath(changelogPageCount(days.length) + 1),
    `${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/${String(CHANGELOG_FIRST_PAGE)}`,
    `${CHANGELOG_PATH}/1999-01-01`,
  ]) {
    expect((await page.request.get(path, { maxRedirects: 0 })).status(), path).toBe(HTTP_STATUS.NOT_FOUND)
  }
})

test("blog opens a published article without browser errors", async ({ appPage, page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.goto("/blog")
  await appPage.waitForAppReady()
  await page.locator('main h3 a[href^="/blog/"]').first().click()
  await expect(page).toHaveURL(/\/blog\/.+/u)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  expect(errors).toEqual([])
})

test.describe("server rendering and client navigation", () => {
  test("/blog renders its heading before JavaScript runs", async ({ pageWithoutJavaScript }) => {
    await pageWithoutJavaScript.goto("/blog")
    await expect(pageWithoutJavaScript.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(pageWithoutJavaScript.locator('main h3 a[href^="/blog/"]').first()).toBeVisible()
  })

  for (const prefix of ["", "/ja-JP", "/pt-BR"]) {
    test(`${prefix || "/"} docs navigation during hydration keeps the next page intact`, async ({ appPage, browserName, page }) => {
      test.skip(browserName !== "chromium", "CPU throttling uses the Chrome DevTools Protocol")
      const errors: string[] = []
      page.on("pageerror", (error) => errors.push(error.message))
      const devtools = await page.context().newCDPSession(page)
      await devtools.send("Emulation.setCPUThrottlingRate", { rate: 6 })
      await page.goto(`${prefix}/docs/getting-started`)
      await appPage.waitForAppReady()
      await page.locator(`a[href="${prefix}/docs/getting-started/installation"]`).first().click()
      await expect(page).toHaveURL(new RegExp(`${prefix}/docs/getting-started/installation$`, "u"))
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await expect(page.locator("html")).toHaveAttribute("lang", prefix === "" ? "en-US" : prefix.slice(1))
      expect(errors).toEqual([])
    })
  }

  test("a docs page whose content is still loading gives way to the page skeleton, and the next page brings its own previous and next links", async ({
    appPage,
    browser,
    page,
  }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    const current = Promise.withResolvers<void>()
    const next = Promise.withResolvers<void>()
    await page.route(ENGLISH_MDX_CHUNK, async (route) => {
      await (route.request().url().includes(INSTALLATION_CHUNK) ? next.promise : current.promise)
      await route.continue()
    })
    await page.goto(GETTING_STARTED_PATH, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    await page.locator(`a[href="${INSTALLATION_PATH}"]`).first().click()
    await expect(page).toHaveURL(INSTALLATION_PATH)
    await expect(page.locator('main[aria-busy="true"]')).toBeVisible()
    current.resolve()
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0)

    next.resolve()
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(INSTALLATION_TITLE ?? "")
    const reference = await browser.newPage()
    await reference.goto(INSTALLATION_PATH)
    await expect(reference.getByRole("heading", { level: 1 })).toHaveText(INSTALLATION_TITLE ?? "")
    const pages = await reference.locator(PAGER).evaluateAll((links) => links.map((link) => link.getAttribute("href")))
    await reference.close()
    expect(pages.length).toBeGreaterThan(0)
    expect(await page.locator(PAGER).evaluateAll((links) => links.map((link) => link.getAttribute("href")))).toEqual(pages)
    expect(errors).toEqual([])
  })
})

test.describe("a slow navigation to the docs", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(turnOnDataSaver)
  })

  test("shows the docs skeleton below the site header until the docs layout and page have loaded", async ({ appPage, page }) => {
    const loaded = Promise.withResolvers<void>()
    await page.goto(ROUTES.HOME, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await page.route(ENGLISH_DOCS_INDEX_CHUNK, async (route) => {
      await loaded.promise
      await route.continue()
    })

    await page.locator(`header a[href="${ROUTES.DOCS.INDEX}"]`).first().click()
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0)
    await expect(page.locator('[aria-busy="true"] [data-slot="skeleton"]').filter({ visible: true }).first()).toBeVisible()
    await expect(page.getByRole("banner")).toBeVisible()

    loaded.resolve()
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(DOCS_TITLE ?? "")
    await expect(page.locator('[aria-busy="true"]').filter({ visible: true })).toHaveCount(0)
  })

  test("keeps the docs sidebar and shows the page skeleton until the next docs page has loaded", async ({ appPage, page }) => {
    const loaded = Promise.withResolvers<void>()
    await page.goto(GETTING_STARTED_PATH, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await page.route(ENGLISH_MDX_CHUNK, async (route) => {
      if (route.request().url().includes(INSTALLATION_CHUNK)) {
        await loaded.promise
      }
      await route.continue()
    })

    await page.locator(`#nd-sidebar a[href="${INSTALLATION_PATH}"]`).click()
    await expect(page.locator('main[aria-busy="true"]')).toBeVisible()
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0)
    await expect(page.locator(`#nd-sidebar a[href="${INSTALLATION_PATH}"]`)).toBeVisible()

    loaded.resolve()
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(INSTALLATION_TITLE ?? "")
    await expect(page.locator('main[aria-busy="true"]')).toHaveCount(0)
  })
})

test.describe("content without the Worker", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(turnOnDataSaver)
  })

  test("client navigations through the docs and the blog request nothing but static files", async ({ appPage, page }) => {
    await page.goto(ROUTES.HOME, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const requests: string[] = []
    page.on("request", (request) => requests.push(new URL(request.url()).pathname))

    await page.locator(`header a[href="${ROUTES.DOCS.INDEX}"]`).first().click()
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(DOCS_TITLE ?? "")
    await page.locator(`a[href="${GETTING_STARTED_PATH}"]`).first().click()
    await expect(page).toHaveURL(GETTING_STARTED_PATH)
    await page.locator(`a[href="${INSTALLATION_PATH}"]`).first().click()
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(INSTALLATION_TITLE ?? "")
    await page.locator(`header a[href="${ROUTES.BLOG.INDEX}"]`).first().click()
    await expect(page).toHaveURL(ROUTES.BLOG.INDEX)
    await page.locator('main h3 a[href^="/blog/"]').first().click()
    await expect(page).toHaveURL(/\/blog\/.+/u)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()

    expect(requests.length).toBeGreaterThan(0)
    expect(requests.filter((pathname) => !STATIC_FILE.test(pathname))).toEqual([])
  })

  for (const { label, locale, prefix, query } of [
    { label: englishFumadocs.search.label, locale: "en-US", prefix: "", query: "installation" },
    { label: polishFumadocs.search.label, locale: "pl-PL", prefix: "/pl-PL", query: "instalacja" },
  ]) {
    test(`the ${locale} docs search downloads its own static index and finds pages in it`, async ({ appPage, page }) => {
      await page.goto(`${prefix}${GETTING_STARTED_PATH}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await appPage.waitForAppReady()
      const requests: string[] = []
      page.on("request", (request) => requests.push(new URL(request.url()).pathname))

      const trigger = page.getByRole("button", { name: new RegExp(`^${label}`, "u") }).first()
      const dialog = page.getByRole("dialog", { name: label })
      await expect(async () => {
        if (!(await dialog.isVisible())) {
          await trigger.click({ timeout: SEARCH_OPEN_TIMEOUT_MS })
        }
        await expect(dialog).toBeVisible({ timeout: SEARCH_OPEN_TIMEOUT_MS })
      }).toPass()
      expect(requests.filter((pathname) => SEARCH_INDEX.test(pathname))).toEqual([])
      await dialog.getByRole("combobox").fill(query)

      await expect(dialog.getByRole("option").first()).toBeVisible()
      expect(requests.flatMap((pathname) => SEARCH_INDEX.exec(pathname)?.groups?.["locale"] ?? [])).toEqual([locale])
      expect(requests.filter((pathname) => !STATIC_FILE.test(pathname))).toEqual([])
    })
  }
})
