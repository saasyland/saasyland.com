import type { Page } from "@playwright/test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

import {
  changelogDateName,
  changelogPageCount,
  changelogPageDays,
  changelogPageOf,
  changelogPagePath,
} from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { HTTP } from "~/src/modules/_core/constants/http"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { entryItems, originOf, readChangelog } from "~/src/lib/build/changelog"

import { PHONE_VIEWPORT, SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { CLIENT_SCRIPT } from "~/e2e/fixtures/client-scripts"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { expect, test } from "~/e2e/fixtures/test"
import { turnOnDataSaver } from "~/e2e/pages/base-page"
import englishChangelogLinks from "~/messages/en-US/components.custom.changelog-links.json" with { type: "json" }
import englishChangelogPage from "~/messages/en-US/components.custom.changelog-page.json" with { type: "json" }
import englishChangelogPager from "~/messages/en-US/components.custom.changelog-pager.json" with { type: "json" }
import englishFumadocs from "~/messages/en-US/fumadocs.json" with { type: "json" }
import englishChangelogPages from "~/messages/en-US/pages.changelog.json" with { type: "json" }
import polishFumadocs from "~/messages/pl-PL/fumadocs.json" with { type: "json" }
import ukrainianFumadocs from "~/messages/uk-UA/fumadocs.json" with { type: "json" }
import { APP_GITHUB_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const titleOf = (file: string) => /^title: "(?<title>.+)"$/mu.exec(readFileSync(file, "utf8"))?.groups?.["title"]

const INSTALLATION_TITLE = titleOf("content/docs/getting-started/installation.en-US.mdx")
const DOCS_TITLE = titleOf("content/docs/index.en-US.mdx")
const mdxChunkIn = (locale: I18n["locale"]): RegExp =>
  new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}[\w.-]+\.${locale}-[\w-]+\.js$`, "u")
const ENGLISH_MDX_CHUNK = mdxChunkIn(I18N.SUPPORTED_LOCALE.EN_US)
const ENGLISH_DOCS_INDEX_CHUNK = new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}docs-index-en-US-[\w-]+\.js$`, "u")
const SEARCH_INDEX = new RegExp(String.raw`^${STATIC_FILES.PATH_PREFIX.BUILD}search-index-(?<locale>[a-zA-Z-]+)-[\da-f]+\.json$`, "u")
const STATIC_FILE = new RegExp(`^(?:${STATIC_FILES.PATH_PREFIX.BUILD}|/fonts/|/images/)`, "u")
const GETTING_STARTED_PATH = `${ROUTES.DOCS.INDEX}/getting-started`
const INSTALLATION_PATH = `${GETTING_STARTED_PATH}/installation`
const GUIDE_PATH = `${ROUTES.DOCS.INDEX}/guides/add-a-feature`
const GUIDE_STEPS = /^## \d+\. /gmu
const INSTALLATION_CHUNK = "/installation."
const PAGER = `#${ELEMENT_IDS.DOCS_CONTENT} > :last-child a`
const PHONE_CONTENTS = `#${ELEMENT_IDS.DOCS_CONTENT} details`
const HEADING_COPY_LINKS = `#${ELEMENT_IDS.DOCS_CONTENT} h2 > [data-heading-link]`
const CHANGELOG_PATH = ROUTES.DOCS.PROJECT.CHANGELOG.INDEX
const ENGLISH_ENTRY = ".en-US.mdx"
const SHORT_COMMIT_LENGTH = 7
const SECTION_HEADINGS = `#${ELEMENT_IDS.DOCS_CONTENT} h2`
const TABLE_OF_CONTENTS_LINKS = "#nd-toc a"
const UNRELEASED_ID = "unreleased"
const DAY_HEADINGS = `#${ELEMENT_IDS.DOCS_CONTENT} h2:not([id="${UNRELEASED_ID}"])`
const MONTH_LENGTH = "YYYY-MM".length

const pagerPaths = (page: Page): Promise<(string | null)[]> =>
  page.locator(PAGER).evaluateAll((links) => links.map((link) => link.getAttribute("href")))

const changelogDayLabel = (date: string): string =>
  changelogDateName({ date, format: I18N.FORMATS.dateTime.calendarWeekday, locale: I18N.DEFAULT_LOCALE })

const allDaysLinks = (dates: readonly string[]): string[] =>
  dates.flatMap((date, index) => {
    const holder = changelogPageOf(index)
    const anchor = (id: string): string => (holder === FUMADOCS.CHANGELOG.FIRST_PAGE ? `#${id}` : `${changelogPagePath(holder)}#${id}`)
    const month = date.slice(0, MONTH_LENGTH)

    return month === dates[index - 1]?.slice(0, MONTH_LENGTH) ? [anchor(date)] : [anchor(month), anchor(date)]
  })

const ENTRY_LINKS = `#${ELEMENT_IDS.DOCS_CONTENT} a[href^="${APP_GITHUB_URL}/pull/"], #${ELEMENT_IDS.DOCS_CONTENT} a[href^="${APP_GITHUB_URL}/commit/"]`

const dayEntryLinks = (date: string): string =>
  `#${ELEMENT_IDS.DOCS_CONTENT} h2[id="${date}"] + ul > li > :is(a[href^="${APP_GITHUB_URL}/pull/"], a[href^="${APP_GITHUB_URL}/commit/"])`

interface EntryLink {
  readonly href: string
  readonly name: string
}

const entryLinkOf = (key: string): EntryLink => {
  if (originOf(key) === FUMADOCS.ENTRY_ORIGIN.PULL_REQUEST) {
    return { href: `${APP_GITHUB_URL}/pull/${key}`, name: englishChangelogLinks.pullRequest.replace("{number}", key) }
  }

  return {
    href: `${APP_GITHUB_URL}/commit/${key}`,
    name: englishChangelogLinks.commit.replace("{commit}", key.slice(0, SHORT_COMMIT_LENGTH)),
  }
}

const inHrefOrder = (links: readonly EntryLink[]): EntryLink[] => links.toSorted((first, second) => first.href.localeCompare(second.href))

const releaseHrefOf = (release: string): string => `${APP_GITHUB_URL}/releases/tag/${release}`

const inEntryOrder = <Entry extends { readonly entry: string }>(entries: readonly Entry[]): Entry[] =>
  entries.toSorted((first, second) => first.entry.localeCompare(second.entry))

const bulletsOf = (key: string): number => entryItems(readFileSync(`${FUMADOCS.CHANGELOG.DIRECTORY}/${key}${ENGLISH_ENTRY}`, "utf8")).length

const perBullet = <Item>({ item, key }: { readonly item: Item; readonly key: string }): Item[] =>
  Array.from({ length: bulletsOf(key) }, () => item)

const changelogPageNumbers = (pages: number): number[] => Array.from({ length: pages }, (_, index) => FUMADOCS.CHANGELOG.FIRST_PAGE + index)

const servedChangelogPage = ({ dates, html, page }: { readonly dates: readonly string[]; readonly html: string; readonly page: Page }) =>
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

test("documentation loads MDX and follows a sidebar link through the router before the page's MDX has loaded", async ({
  appPage,
  page,
}) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  const mdx = Promise.withResolvers<void>()
  await page.route(ENGLISH_MDX_CHUNK, async (route) => {
    await mdx.promise
    await route.continue()
  })
  await page.goto(ROUTES.DOCS.GETTING_STARTED)
  await appPage.waitForAppReady()
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await page.evaluate(() => (document.documentElement.dataset["docsNavigation"] = "same-document"))
  await page.locator('a[href="/docs/getting-started/installation"]').first().click()
  mdx.resolve()
  await expect(page).toHaveURL(/\/docs\/getting-started\/installation$/u)
  expect(INSTALLATION_TITLE).toBeDefined()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(INSTALLATION_TITLE ?? "")
  await expect(page.locator("html")).toHaveAttribute("data-docs-navigation", "same-document")
  expect(errors).toStrictEqual([])
})

test("the docs' steps follow each other without a gap, also a step whose source wraps onto several lines", async ({ appPage, page }) => {
  await appPage.open(GETTING_STARTED_PATH)
  const steps = page.locator(".fd-step")
  await expect(steps.locator(":scope > p")).not.toHaveCount(0)

  const gaps = await steps.evaluateAll((items) =>
    items.slice(1).map((step, index) => Math.round(step.getBoundingClientRect().top - (items[index]?.getBoundingClientRect().bottom ?? 0))),
  )
  expect(gaps).toStrictEqual(gaps.map(() => 0))
})

test("a guide's numbered headings are its steps, in order, each one an anchor that its table of contents links", async ({
  pageWithoutJavaScript,
}) => {
  await pageWithoutJavaScript.goto(GUIDE_PATH)
  const headings = pageWithoutJavaScript.locator(`#${ELEMENT_IDS.DOCS_CONTENT} .fd-steps > .fd-step > h2:first-child`)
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
  const anchor = await link.getAttribute("href")
  assert.ok(anchor)

  await link.click()
  await expect(pageWithoutJavaScript).toHaveURL(`${INSTALLATION_PATH}${anchor}`)
  await expect(pageWithoutJavaScript.locator(`[id="${anchor.slice(1)}"]`)).toBeInViewport()
})

test("a heading's copy link copies the heading's address once the page has hydrated, and leads to it", async ({
  appPage,
  baseURL,
  page,
  readClipboard,
}) => {
  await appPage.open(INSTALLATION_PATH)
  const link = page.locator(HEADING_COPY_LINKS).first()
  await waitForHydration(link)
  const anchor = await link.getAttribute("href")
  assert.ok(anchor)

  await link.click()
  await expect(link).toHaveAccessibleName(englishFumadocs.copy.linkCopied)
  expect(await readClipboard()).toBe(`${baseURL ?? ""}${INSTALLATION_PATH}${anchor}`)
  await expect(page).toHaveURL(`${INSTALLATION_PATH}${anchor}`)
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
  expect(
    await pageWithoutJavaScript.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0)
})

test.describe("the table of contents at the top of a docs page on a phone", () => {
  test("opens with JavaScript turned off, and its links lead to their headings", async ({ pageWithoutJavaScript }) => {
    await pageWithoutJavaScript.setViewportSize(PHONE_VIEWPORT)
    await pageWithoutJavaScript.goto(INSTALLATION_PATH)
    const contents = pageWithoutJavaScript.locator(PHONE_CONTENTS).first()
    await contents.locator("summary").click()
    await expect(contents).toHaveAttribute("open", "")
    const link = contents.getByRole("link").first()
    const anchor = await link.getAttribute("href")
    assert.ok(anchor)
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
    const contents = page.locator(PHONE_CONTENTS).first()

    await test.step("tap it before the scripts have run", async () => {
      await page.goto(INSTALLATION_PATH, { waitUntil: "commit" })
      await contents.locator("summary").click()
      await expect(contents).toHaveAttribute("open", "")
    })

    await test.step("it stays open once the page has hydrated, and still closes on a tap", async () => {
      scripts.resolve()
      await appPage.waitForAppReady()
      await waitForHydration(contents)

      await expect(contents).toHaveAttribute("open", "")
      await contents.locator("summary").click()
      await expect(contents).not.toHaveAttribute("open")
    })

    await test.step("leave it open, and it is closed on the next page", async () => {
      await contents.locator("summary").click()
      await expect(contents).toHaveAttribute("open", "")
      const next = page.locator(PAGER).last()
      const nextPath = await next.getAttribute("href")
      assert.ok(nextPath)
      await next.click()
      await expect(page).toHaveURL(nextPath)
      await expect(contents).toBeVisible()
      await expect(contents).not.toHaveAttribute("open")
    })
  })
})

test("Polish documentation retains its locale during navigation", async ({ appPage, page }) => {
  await page.goto("/pl-PL/docs/getting-started")
  await appPage.waitForAppReady()
  await expect(page.locator("html")).toHaveAttribute("lang", I18N.SUPPORTED_LOCALE.PL_PL)
  await page.locator('a[href="/pl-PL/docs/getting-started/installation"]').first().click()
  await expect(page).toHaveURL(/\/pl-PL\/docs\/getting-started\/installation$/u)
  await expect(page.locator("html")).toHaveAttribute("lang", I18N.SUPPORTED_LOCALE.PL_PL)
})

test("the changelog lists its newest days under their dates, newest first, a fixed number to a page, every bullet ending with a link to its pull request or commit named for screen readers, and lists every day by month beside them", async ({
  appPage,
  page,
}) => {
  const { days, unreleased } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const newest = changelogPageDays({ days, page: FUMADOCS.CHANGELOG.FIRST_PAGE })
  const sections = [{ date: UNRELEASED_ID, entries: unreleased }, ...newest].filter(({ entries }) => entries.some(Boolean))
  await page.goto(CHANGELOG_PATH)
  await appPage.waitForAppReady()
  const found = await page
    .locator(ENTRY_LINKS)
    .evaluateAll((anchors) =>
      anchors.map((anchor) => ({ href: anchor.getAttribute("href") ?? "", name: anchor.getAttribute("aria-label") ?? "" })),
    )
  expect(newest).toHaveLength(Math.min(days.length, FUMADOCS.CHANGELOG.DAYS_PER_PAGE))
  expect(inHrefOrder(found)).toStrictEqual(
    inHrefOrder(sections.flatMap(({ entries }) => entries).flatMap(({ key }) => perBullet({ item: entryLinkOf(key), key }))),
  )
  expect(await page.locator(SECTION_HEADINGS).evaluateAll((headings) => headings.map(({ id }) => id))).toStrictEqual(
    sections.map(({ date }) => date),
  )
  const allDays = allDaysLinks(days.map(({ date }) => date))
  await expect(page.getByRole("navigation", { exact: true, name: englishChangelogPage.allDays })).toBeVisible()
  expect(
    await page.locator(TABLE_OF_CONTENTS_LINKS).evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href"))),
  ).toStrictEqual(allDays)
})

test("the oldest day in the first page's list of all days opens the changelog page that holds it, at that day", async ({
  appPage,
  page,
}) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const oldest = String(days.at(-1)?.date)
  await page.goto(CHANGELOG_PATH)
  await appPage.waitForAppReady()

  await page.locator(TABLE_OF_CONTENTS_LINKS).last().click()

  await expect(page).toHaveURL(`${changelogPagePath(changelogPageCount(days.length))}#${oldest}`)
  await expect(page.locator(`#${ELEMENT_IDS.DOCS_CONTENT} h2[id="${oldest}"]`)).toBeInViewport()
})

test("on a phone, every page of the changelog lists every day in the dropdown at its top", async ({ page }) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const dates = days.map(({ date }) => date)
  const [newestDay = ""] = dates
  await page.setViewportSize(PHONE_VIEWPORT)
  await page.goto(changelogPagePath(FUMADOCS.CHANGELOG.FIRST_PAGE + 1))
  const dropdown = page.locator(PHONE_CONTENTS).first()
  const summary = dropdown.locator("summary")
  await expect(summary).toHaveText(englishChangelogPage.allDays)
  await summary.click()
  await expect(dropdown).toHaveAttribute("open", "")
  await expect(dropdown.getByRole("link", { exact: true, name: changelogDayLabel(newestDay) })).toBeVisible()
  await expect(dropdown.getByRole("link")).toHaveCount(allDaysLinks(dates).length)
})

test("every page of the changelog lists its own days, links every bullet to its pull request or commit and to the first release that shipped it, and leads to the pages around it", async ({
  page,
}) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const pages = changelogPageCount(days.length)
  expect(pages).toBeGreaterThan(FUMADOCS.CHANGELOG.FIRST_PAGE)
  expect(days.at(-1)?.entries.filter(({ release }) => release)).toStrictEqual([])
  expect(days.flatMap(({ entries }) => entries.map(({ key }) => originOf(key)))).toContain(FUMADOCS.ENTRY_ORIGIN.COMMIT)
  for (const number of changelogPageNumbers(pages)) {
    const path = changelogPagePath(number)
    const response = await page.request.get(path)
    expect(response.status(), path).toBe(HTTP.STATUS.OK)
    const shown = changelogPageDays({ days, page: number })
    const served = await servedChangelogPage({ dates: shown.map(({ date }) => date), html: await response.text(), page })
    expect(served.days, path).toStrictEqual(shown.map(({ date }) => date))
    for (const { date, entries } of shown) {
      const expected = entries.flatMap(({ key, release }) =>
        perBullet({ item: { entry: entryLinkOf(key).href, release: release ? releaseHrefOf(release) : "" }, key }),
      )
      expect(inEntryOrder(served.links[date] ?? []), date).toStrictEqual(inEntryOrder(expected))
    }

    expect(served.pager, path).toStrictEqual({
      current: [englishChangelogPager.page.replace("{page, number}", String(number))],
      newer: number > FUMADOCS.CHANGELOG.FIRST_PAGE ? 1 : 0,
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
  expect(pages).toBeGreaterThan(FUMADOCS.CHANGELOG.FIRST_PAGE)
  for (const number of new Set([FUMADOCS.CHANGELOG.FIRST_PAGE, Math.ceil((FUMADOCS.CHANGELOG.FIRST_PAGE + pages) / 2), pages])) {
    await page.goto(changelogPagePath(number))
    await appPage.waitForAppReady()
    const pager = page.getByRole("navigation", { name: englishChangelogPager.label })
    const name = englishChangelogPager.page.replace("{page, number}", String(number))
    await expect(pager.getByRole("link", { exact: true, name })).toHaveAttribute("aria-current", "page")
    await expect(pager.getByRole("link", { exact: true, name: englishChangelogPager.newer })).toHaveCount(
      number > FUMADOCS.CHANGELOG.FIRST_PAGE ? 1 : 0,
    )
    await expect(pager.getByRole("link", { exact: true, name: englishChangelogPager.older })).toHaveCount(number < pages ? 1 : 0)
  }

  await page.goto(CHANGELOG_PATH)
  await appPage.waitForAppReady()
  await page
    .getByRole("navigation", { name: englishChangelogPager.label })
    .getByRole("link", { exact: true, name: englishChangelogPager.older })
    .click()
  await expect(page).toHaveURL(changelogPagePath(FUMADOCS.CHANGELOG.FIRST_PAGE + 1))
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    englishChangelogPages.metadata.title.replace("{page, number}", String(FUMADOCS.CHANGELOG.FIRST_PAGE + 1)),
  )
})

test("a link to a day of the changelog, or to the page each day had, opens the changelog page that holds that day at that day", async ({
  appPage,
  page,
}) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const oldest = days.at(-1)
  assert.ok(oldest)
  const { date } = oldest
  const holder = changelogPagePath(changelogPageOf(days.length - 1))
  const dayPage = await page.request.get(`${CHANGELOG_PATH}/${date}`, { maxRedirects: 0 })
  expect(dayPage.status()).toBe(HTTP.STATUS.MOVED_PERMANENTLY)
  expect(dayPage.headers()["location"]).toBe(`${holder}#${date}`)
  for (const link of [`${holder}#${date}`, `${CHANGELOG_PATH}/${date}`]) {
    await page.goto(link)
    await appPage.waitForAppReady()
    await expect(page).toHaveURL(`${holder}#${date}`)
    await expect(page.locator(`#${ELEMENT_IDS.DOCS_CONTENT} h2[id="${date}"]`)).toBeInViewport()
  }
})

test("the changelog answers a page or a day it does not have as not found", async ({ page }) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  for (const path of [
    changelogPagePath(changelogPageCount(days.length) + 1),
    `${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/${FUMADOCS.CHANGELOG.FIRST_PAGE}`,
    `${CHANGELOG_PATH}/1999-01-01`,
  ]) {
    const response = await page.request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(HTTP.STATUS.NOT_FOUND)
  }
})

test("blog opens a published article without browser errors", async ({ appPage, page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.goto(ROUTES.BLOG.INDEX)
  await appPage.waitForAppReady()
  await page.locator('main h3 a[href^="/blog/"]').first().click()
  await expect(page).toHaveURL(/\/blog\/.+/u)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  expect(errors).toStrictEqual([])
})

test.describe("server rendering and client navigation", () => {
  test("/blog renders its heading before JavaScript runs", async ({ pageWithoutJavaScript }) => {
    await pageWithoutJavaScript.goto(ROUTES.BLOG.INDEX)
    await expect(pageWithoutJavaScript.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(pageWithoutJavaScript.locator('main h3 a[href^="/blog/"]').first()).toBeVisible()
  })

  for (const locale of [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.JA_JP, I18N.SUPPORTED_LOCALE.PT_BR]) {
    test(`${localizePathname({ locale, pathname: ROUTES.HOME })} docs navigation during hydration keeps the next page intact`, async ({
      appPage,
      page,
    }) => {
      const errors: string[] = []
      page.on("pageerror", (error) => errors.push(error.message))
      const pressed = Promise.withResolvers<void>()
      await page.route(mdxChunkIn(locale), async (route) => {
        if (!route.request().url().includes(INSTALLATION_CHUNK)) {
          await pressed.promise
        }

        await route.continue()
      })
      const installation = localizePathname({ locale, pathname: INSTALLATION_PATH })
      await page.goto(localizePathname({ locale, pathname: GETTING_STARTED_PATH }))
      await appPage.waitForAppReady()
      await page.locator(`a[href="${installation}"]`).first().click()
      pressed.resolve()
      await expect(page).toHaveURL(new RegExp(`${installation}$`, "u"))
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await expect(page.locator("html")).toHaveAttribute("lang", locale)
      expect(errors).toStrictEqual([])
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
    await appPage.open(GETTING_STARTED_PATH)

    await test.step("press the link to the next page while both pages' content is held", async () => {
      await page.locator(`a[href="${INSTALLATION_PATH}"]`).first().click()
      await expect(page).toHaveURL(INSTALLATION_PATH)
      await expect(page.locator('main[aria-busy="true"]')).toBeVisible()
      current.resolve()
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0)
    })

    const expected = await test.step("read the previous and next links of the next page, opened directly", async () => {
      await using reference = await browser.newPage()
      await reference.goto(INSTALLATION_PATH)
      await expect(reference.getByRole("heading", { level: 1 })).toHaveText(INSTALLATION_TITLE ?? "")
      const links = await pagerPaths(reference)
      expect(links.length).toBeGreaterThan(0)

      return links
    })

    await test.step("the next page's content arrives with the same links", async () => {
      next.resolve()
      await appPage.waitForAppReady()
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(INSTALLATION_TITLE ?? "")
      await expect.poll(() => pagerPaths(page)).toStrictEqual(expected)
    })

    expect(errors).toStrictEqual([])
  })
})

test.describe("a slow navigation to the docs", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(turnOnDataSaver)
  })

  test("shows the docs skeleton below the site header until the docs layout and page have loaded", async ({ appPage, page }) => {
    const loaded = Promise.withResolvers<void>()
    await appPage.open(ROUTES.HOME)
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
    await appPage.open(GETTING_STARTED_PATH)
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
    await appPage.open(ROUTES.HOME)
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
    expect(requests.filter((pathname) => !STATIC_FILE.test(pathname))).toStrictEqual([])
  })

  for (const { label, locale, prefix, query } of [
    { label: englishFumadocs.search.label, locale: I18N.SUPPORTED_LOCALE.EN_US, prefix: "", query: "installation" },
    { label: polishFumadocs.search.label, locale: I18N.SUPPORTED_LOCALE.PL_PL, prefix: "/pl-PL", query: "instalacja" },
  ]) {
    test(`the ${locale} docs search downloads its own static index and finds pages in it`, async ({ appPage, page }) => {
      await appPage.open(`${prefix}${GETTING_STARTED_PATH}`)
      const requests: string[] = []
      page.on("request", (request) => requests.push(new URL(request.url()).pathname))

      const trigger = page.getByRole("button", { name: new RegExp(`^${label}`, "u") }).first()
      const dialog = page.getByRole("dialog", { name: label })
      await waitForHydration(trigger)
      await trigger.click()
      await expect(dialog).toBeVisible()
      expect(requests.filter((pathname) => SEARCH_INDEX.test(pathname))).toStrictEqual([])
      await dialog.getByRole("combobox").fill(query)

      await expect(dialog.getByRole("option").first()).toBeVisible()
      expect(requests.flatMap((pathname) => SEARCH_INDEX.exec(pathname)?.groups?.["locale"] ?? [])).toStrictEqual([locale])
      expect(requests.filter((pathname) => !STATIC_FILE.test(pathname))).toStrictEqual([])
    })
  }
})
