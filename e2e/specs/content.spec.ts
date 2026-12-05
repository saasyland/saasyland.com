import { readFileSync } from "node:fs"

import englishChangelogLinks from "../../messages/en-US/components.custom.changelog-links.json" with { type: "json" }
import englishFumadocs from "../../messages/en-US/fumadocs.json" with { type: "json" }
import polishFumadocs from "../../messages/pl-PL/fumadocs.json" with { type: "json" }
import { DOCS_CONTENT_ID } from "../../src/data/navigation.constants"
import { I18N } from "../../src/integrations/use-intl/i18n.config"
import { CHANGELOG_DIRECTORY, ENTRY_ORIGIN, entryItems, latestDays, originOf, readChangelog } from "../../src/lib/changelog"
import { changelogDayPath } from "../../src/lib/changelog-day"
import { APP_GITHUB_URL } from "../../src/presentation/branding"
import { ROUTES } from "../../src/routes"
import { expect, test } from "../fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL, turnOnDataSaver } from "../pages/base-page"

const titleOf = (file: string) => /^title: "(?<title>.+)"$/mu.exec(readFileSync(file, "utf8"))?.groups?.["title"]

const INSTALLATION_TITLE = titleOf("content/docs/getting-started/installation.en-US.mdx")
const DOCS_TITLE = titleOf("content/docs/index.en-US.mdx")
const ENGLISH_MDX_CHUNK = /\/assets\/[\w.-]+\.en-US-[\w-]+\.js$/u
const ENGLISH_DOCS_INDEX_CHUNK = /\/assets\/docs-index-en-US-[\w-]+\.js$/u
const SEARCH_INDEX = /^\/assets\/search-index-(?<locale>[a-zA-Z-]+)-[\da-f]+\.json$/u
const SEARCH_OPEN_TIMEOUT_MS = 2000
const STATIC_FILE = /^\/(?:assets|fonts|images)\//u
const GETTING_STARTED_PATH = `${ROUTES.DOCS.INDEX}/getting-started`
const INSTALLATION_PATH = `${GETTING_STARTED_PATH}/installation`
const INSTALLATION_CHUNK = "/installation.en-US-"
const PAGER = `#${DOCS_CONTENT_ID} > :last-child a`
const CHANGELOG_PATH = ROUTES.DOCS.PROJECT.CHANGELOG
const ENGLISH_ENTRY = ".en-US.mdx"
const SHORT_COMMIT_LENGTH = 7
const DAY_LINKS = `#${DOCS_CONTENT_ID} a[href^="${CHANGELOG_PATH}/"]`
const ENTRY_LINKS = `#${DOCS_CONTENT_ID} a[href^="${APP_GITHUB_URL}/pull/"], #${DOCS_CONTENT_ID} a[href^="${APP_GITHUB_URL}/commit/"]`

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

const perBullet = <Item>(key: string, item: Item): Item[] => Array.from({ length: bulletsOf(key) }, () => item)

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

test("Polish documentation retains its locale during navigation", async ({ appPage, page }) => {
  await page.goto("/pl-PL/docs/getting-started")
  await appPage.waitForAppReady()
  await expect(page.locator("html")).toHaveAttribute("lang", "pl-PL")
  await page.locator('a[href="/pl-PL/docs/getting-started/installation"]').first().click()
  await expect(page).toHaveURL(/\/pl-PL\/docs\/getting-started\/installation$/u)
  await expect(page.locator("html")).toHaveAttribute("lang", "pl-PL")
})

test("the changelog shows its newest days in full, every bullet ending with a link to its pull request or commit named for screen readers, and links the page of every day", async ({
  appPage,
  page,
}) => {
  const { days, unreleased } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const shown = [...unreleased, ...latestDays(days).flatMap(({ entries }) => entries)]
  await page.goto(CHANGELOG_PATH)
  await appPage.waitForAppReady()
  const found = await page
    .locator(ENTRY_LINKS)
    .evaluateAll((anchors) => anchors.map((anchor) => ({ href: anchor.getAttribute("href") ?? "", name: anchor.getAttribute("aria-label") ?? "" })))
  expect(found.toSorted(byHref)).toStrictEqual(shown.flatMap(({ key }) => perBullet(key, entryLinkOf(key))).toSorted(byHref))
  const dayLinks = await page.locator(DAY_LINKS).evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href")))
  expect(dayLinks).toStrictEqual(days.map(({ date }) => changelogDayPath(date)))
})

test("a day of the changelog links every bullet to its pull request or commit and to the first release that shipped it, and no entry merged before the first release", async ({
  appPage,
  page,
}) => {
  const { days } = await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE })
  const firstReleased = days.findLast(({ entries }) => entries.some(({ release }) => release !== undefined))
  const fromCommit = days.find(({ entries }) => entries.some(({ key }) => originOf(key) === ENTRY_ORIGIN.COMMIT))
  expect(days.at(-1)?.entries.every(({ release }) => release === undefined)).toBe(true)
  for (const day of new Set([firstReleased, fromCommit, days.at(-1)])) {
    await page.goto(changelogDayPath(day?.date ?? ""))
    await appPage.waitForAppReady()
    const links = await page.locator(ENTRY_LINKS).evaluateAll((anchors) =>
      anchors.map((anchor) => ({ entry: anchor.getAttribute("href") ?? "", release: anchor.nextElementSibling?.getAttribute("href") ?? "" })),
    )
    const expected = (day?.entries ?? []).flatMap(({ key, release }) =>
      perBullet(key, { entry: entryLinkOf(key).href, release: release === undefined ? "" : releaseHrefOf(release) }),
    )
    expect(links.toSorted(byEntry)).toStrictEqual(expected.toSorted(byEntry))
  }
})
