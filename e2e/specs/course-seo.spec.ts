import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ROBOTS } from "~/src/modules/_core/constants/seo"
import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"

import { localizedUrl } from "~/src/lib/seo/seo"

import { TEST_COURSE, TEST_LESSONS, TEST_PREVIEW_LESSON, testLessonPath } from "~/e2e/data/courses"
import { breadcrumbTrails, englishUrl, nodesOf, structuredDataNodes } from "~/e2e/fixtures/structured-data"
import { expect, test } from "~/e2e/fixtures/test"
import polishCourseMessages from "~/messages/pl-PL/pages.courses.json" with { type: "json" }
import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const URL_ENTRY = /<url>\s*<loc>(?<url>[^<]+)<\/loc>\s*<lastmod>(?<lastmod>\d{4}-\d{2}-\d{2})<\/lastmod>/gu
const XML_CONTENT_TYPE = /^application\/xml/u
const CRAWLER_USER_AGENT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
const PENDING_BOUNDARY = "<!--$?-->"
const STREAMED_SEGMENT = '<div hidden id="S:'
const PLAYER_POSTER = 'class="media-poster-image"'

const LOCKED_LESSONS = TEST_LESSONS.filter(({ access }) => access !== LESSON_ACCESS.PREVIEW)
const COURSE_PATH = `${ROUTES.COURSES}/${TEST_COURSE.slug}`
const POLISH = "pl-PL"

const inPolish = (pathname: string): string => localizedUrl({ baseUrl: APP_URL, locale: POLISH, pathname })

const inEveryLocale = (pathname: string): string[] =>
  I18N.SUPPORTED_LOCALES.map((locale) => `${APP_URL}${localizePathname({ locale, pathname })}`)

const collectionPageSchema = zod.object({ "@type": zod.literal("CollectionPage"), mainEntity: zod.object({ "@id": zod.string() }) })

const listedCourseSchema = zod.object({ url: zod.string() })

const itemListSchema = zod.object({
  "@id": zod.string(),
  "@type": zod.literal("ItemList"),
  itemListElement: zod.array(listedCourseSchema),
})

const trailAddresses = (nodes: readonly unknown[]): string[][] => breadcrumbTrails(nodes).map((trail) => trail.map(({ item }) => item))

const offerSchema = zod.object({ category: zod.string(), price: zod.number() })

const courseSchema = zod.object({
  "@type": zod.literal("Course"),
  inLanguage: zod.string(),
  name: zod.string(),
  offers: zod.array(offerSchema).nonempty(),
  provider: zod.object({ "@type": zod.literal("Organization") }),
  url: zod.string(),
})

test("the course sitemap lists the catalogue, the course and its free lesson in every locale with the day each last changed, and no lesson a visitor may not watch", async ({
  request,
}) => {
  const response = await request.get(ROUTES.SITEMAPS.COURSES)
  const text = await response.text()
  const entries = Object.fromEntries(Array.from(text.matchAll(URL_ENTRY), ({ groups }) => [groups?.["url"] ?? "", groups?.["lastmod"]]))
  const listed = Object.keys(entries)

  expect(response.status()).toBe(HTTP_STATUS.OK)
  expect(response.headers()["content-type"]).toMatch(XML_CONTENT_TYPE)
  for (const url of [
    ...inEveryLocale(ROUTES.COURSES),
    ...inEveryLocale(COURSE_PATH),
    ...inEveryLocale(testLessonPath(TEST_PREVIEW_LESSON.slug)),
  ]) {
    expect(listed).toContain(url)
  }

  for (const lesson of LOCKED_LESSONS) {
    expect(listed.filter((url) => url.endsWith(testLessonPath(lesson.slug)))).toStrictEqual([])
  }
})

test("a course page describes its course and its place under the catalogue in structured data, and a lesson outside the sitemap stays out of search results", async ({
  page,
  request,
}) => {
  const response = await request.get(localizePathname({ locale: POLISH, pathname: COURSE_PATH }))
  const nodes = structuredDataNodes(await response.text())

  expect(nodesOf({ nodes, schema: courseSchema })).toStrictEqual([
    expect.objectContaining({ inLanguage: POLISH, name: TEST_COURSE.title[POLISH], url: inPolish(COURSE_PATH) }),
  ])
  expect(trailAddresses(nodes)).toStrictEqual([[inPolish(ROUTES.HOME), inPolish(ROUTES.COURSES), inPolish(COURSE_PATH)]])

  const robots = page.locator('head > meta[name="robots"]')

  await page.goto(testLessonPath(TEST_PREVIEW_LESSON.slug))
  await expect(robots).toHaveAttribute("content", ROBOTS.NOINDEX_NOFOLLOW)
  for (const lesson of LOCKED_LESSONS) {
    await page.goto(testLessonPath(lesson.slug))
    await expect(robots).toHaveAttribute("content", ROBOTS.NOINDEX)
  }
})

test("a lesson a visitor may watch is a web page whose breadcrumb leads through the catalogue and its course, in its language", async ({
  request,
}) => {
  const lesson = testLessonPath(TEST_PREVIEW_LESSON.slug)
  const response = await request.get(localizePathname({ locale: POLISH, pathname: lesson }))
  const nodes = structuredDataNodes(await response.text())

  expect(breadcrumbTrails(nodes)).toStrictEqual([
    [
      { item: inPolish(ROUTES.HOME), name: APP_NAME },
      { item: inPolish(ROUTES.COURSES), name: polishCourseMessages.course.breadcrumb },
      { item: inPolish(COURSE_PATH), name: TEST_COURSE.title[POLISH] },
      { item: inPolish(lesson), name: TEST_PREVIEW_LESSON.title[POLISH] },
    ],
  ])
})

test("the course catalogue is a collection page whose main entity lists the published courses, under the home page in its breadcrumb", async ({
  request,
}) => {
  const response = await request.get(ROUTES.COURSES)
  const nodes = structuredDataNodes(await response.text())
  const [catalogue] = nodesOf({ nodes, schema: collectionPageSchema })
  const lists = nodesOf({ nodes, schema: itemListSchema })

  expect(lists.map((list) => list["@id"])).toStrictEqual([catalogue?.mainEntity["@id"]])
  expect(lists.flatMap((list) => list.itemListElement.map(({ url }) => url))).toContain(englishUrl(COURSE_PATH))
  expect(trailAddresses(nodes)).toStrictEqual([[englishUrl(ROUTES.HOME), englishUrl(ROUTES.COURSES)]])
})

test("a crawler gets a lesson with every streamed section already in place, the player included", async ({ request }) => {
  const response = await request.get(testLessonPath(TEST_PREVIEW_LESSON.slug), { headers: { "User-Agent": CRAWLER_USER_AGENT } })
  const html = await response.text()

  expect(html).not.toContain(PENDING_BOUNDARY)
  expect(html).not.toContain(STREAMED_SEGMENT)
  expect(html).toContain(PLAYER_POSTER)
})
