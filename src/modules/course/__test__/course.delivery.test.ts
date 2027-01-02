import { env } from "cloudflare:workers"

import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { IDS, LESSON_IDS, makeTextLesson, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { COURSE } from "~/src/modules/course/course.constants"
import { coverVariantKey } from "~/src/modules/course/course.cover"
import { coursePagesModified, serveCourseSitemap, serveCover } from "~/src/modules/course/course.delivery"
import { course } from "~/src/modules/course/course.schema"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { video } from "~/src/modules/video/video.schema"

import { edgeCache, stubEdgeCache } from "~/src/lib/testing/mocks/cache"
import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ORIGIN = "https://saasyland.test"
const COVER = "covers/0195a2b4-6c8d-7e9f-8a0b-00000000c0c0/0195a2b4-6c8d-7e9f-8a0b-00000000c0e1.webp"
const SMALL = coverVariantKey({ cover: COVER, width: 480 })
const BYTES = "RIFF-cover"

const request = ({ init, key }: { readonly init?: RequestInit; readonly key: string }): Promise<Response> =>
  serveCover({ request: new Request(`${ORIGIN}/media/${key}`, init) })

beforeEach(async () => {
  stubEdgeCache()
  await env.MEDIA.put(COVER, BYTES)
  await env.MEDIA.put(SMALL, BYTES)
})

describe(serveCover, () => {
  it("serves each size of a cover with its type and a public, immutable cache policy", async () => {
    await Array.fromAsync([COVER, SMALL], async (key) => {
      const response = await request({ key })

      expect(response.status).toBe(HTTP.STATUS.OK)
      await expect(response.text()).resolves.toBe(BYTES)
      expect(Object.fromEntries(response.headers)).toMatchObject({
        "cache-control": "public, max-age=31536000, immutable",
        "content-length": String(BYTES.length),
        "content-type": "image/webp",
      })
    })
  })

  it("keeps a copy at the edge and serves repeats from it without reading R2", async () => {
    await request({ key: COVER })
    await flushWaitUntil()

    expect(edgeCache.entries.has(`${ORIGIN}/media/${COVER}`)).toBe(true)

    const get = vi.spyOn(env.MEDIA, "get")
    const repeat = await request({ key: COVER })

    await expect(repeat.text()).resolves.toBe(BYTES)
    expect(get).not.toHaveBeenCalled()
  })

  it("answers HEAD with the headers alone", async () => {
    const response = await request({ init: { method: HTTP.METHOD.HEAD }, key: COVER })

    expect(response.status).toBe(HTTP.STATUS.OK)
    expect(response.headers.get("content-length")).toBe(String(BYTES.length))
    await expect(response.text()).resolves.toBe("")
  })

  it.each([HTTP.METHOD.GET, HTTP.METHOD.HEAD])("reports a cover that is not stored as not found on %s", async (method) => {
    const response = await request({ init: { method }, key: COVER.replace("c0e1", "c0e2") })

    expect(response.status).toBe(HTTP.STATUS.NOT_FOUND)
  })

  it.each([
    "covers/0195a2b4-6c8d-7e9f-8a0b-00000000c0c0/0195a2b4-6c8d-7e9f-8a0b-00000000c0e1.gif",
    "covers/0195a2b4-6c8d-7e9f-8a0b-00000000c0c0/notes.webp",
    "covers/0195a2b4-6c8d-7e9f-8a0b-00000000c0c0/0195a2b4-6c8d-7e9f-8a0b-00000000c0e1/../x.webp",
  ])("refuses a path that is no cover: %s", async (key) => {
    const get = vi.spyOn(env.MEDIA, "get")

    const response = await request({ key })

    expect(response.status).toBe(HTTP.STATUS.NOT_FOUND)
    expect(get).not.toHaveBeenCalled()
  })
})

const SITEMAP_ENTRY = /<url>\s*<loc>(?<url>[^<]+)<\/loc>\s*<lastmod>(?<lastmod>[^<]+)<\/lastmod>/gu
const BASE_TIME = new Date("2026-01-01T00:00:00.000Z")

const requestSitemap = (init?: RequestInit): Promise<Response> =>
  serveCourseSitemap({ request: new Request(`${ORIGIN}${ROUTES.SITEMAPS.COURSES}`, init) })

const readSitemap = async (): Promise<Record<string, string>> => {
  const response = await requestSitemap()

  const xml = await response.text()

  return Object.fromEntries(Array.from(xml.matchAll(SITEMAP_ENTRY), ({ groups }) => [groups?.["url"] ?? "", groups?.["lastmod"] ?? ""]))
}

const inEveryLocale = ({ lastmod, pathname }: { readonly lastmod: string; readonly pathname: string }): [string, string][] =>
  I18N.SUPPORTED_LOCALES.map((locale) => [
    locale === I18N.DEFAULT_LOCALE ? `${APP_URL}${pathname}` : `${APP_URL}/${locale}${pathname}`,
    lastmod,
  ])

describe(serveCourseSitemap, () => {
  beforeEach(async () => {
    await seedCatalogue()
    await Promise.all([
      db.update(course).set({ updatedAt: BASE_TIME }),
      db.update(chapter).set({ updatedAt: BASE_TIME }),
      db.update(lesson).set({ updatedAt: BASE_TIME }),
      db.update(video).set({ updatedAt: BASE_TIME }),
    ])
  })

  it("lists the catalogue, every published course and the lessons a visitor may watch, each in every locale with the day it last changed", async () => {
    await Promise.all([
      db
        .update(chapter)
        .set({ updatedAt: new Date("2026-02-01T12:00:00.000Z") })
        .where(eq(chapter.id, IDS.CHAPTER_ONE)),
      db
        .update(video)
        .set({ updatedAt: new Date("2026-03-01T12:00:00.000Z") })
        .where(eq(video.id, IDS.VIDEO)),
      db
        .update(lesson)
        .set({ updatedAt: new Date("2026-04-01T12:00:00.000Z") })
        .where(eq(lesson.id, LESSON_IDS.PAID_WITHOUT_VIDEO)),
      db
        .update(lesson)
        .set({ updatedAt: new Date("2027-01-01T12:00:00.000Z") })
        .where(eq(lesson.id, LESSON_IDS.DRAFT)),
      db
        .update(course)
        .set({ updatedAt: new Date("2026-01-15T12:00:00.000Z") })
        .where(eq(course.id, IDS.TUTORIAL)),
    ])

    await expect(readSitemap()).resolves.toStrictEqual(
      Object.fromEntries([
        ...inEveryLocale({ lastmod: "2026-04-01", pathname: ROUTES.COURSES.INDEX }),
        ...inEveryLocale({ lastmod: "2026-01-15", pathname: `${ROUTES.COURSES.INDEX}/one-off` }),
        ...inEveryLocale({ lastmod: "2026-04-01", pathname: `${ROUTES.COURSES.INDEX}/the-walkthrough` }),
        ...inEveryLocale({ lastmod: "2026-03-01", pathname: `${ROUTES.COURSES.INDEX}/the-walkthrough/boundaries` }),
      ]),
    )
  })

  it("dates a lesson without a video by the lesson alone", async () => {
    await makeTextLesson(LESSON_IDS.PREVIEW)
    await db
      .update(lesson)
      .set({ updatedAt: new Date("2026-05-01T00:00:00.000Z") })
      .where(eq(lesson.id, LESSON_IDS.PREVIEW))

    await expect(readSitemap()).resolves.toMatchObject(
      Object.fromEntries(inEveryLocale({ lastmod: "2026-05-01", pathname: `${ROUTES.COURSES.INDEX}/the-walkthrough/boundaries` })),
    )
  })

  it("lists nothing while no course is published, and then has no date for the sitemap index", async () => {
    await db.update(course).set({ status: COURSE.STATUS.DRAFT })

    await expect(readSitemap()).resolves.toStrictEqual({})
    await expect(coursePagesModified()).resolves.toBeUndefined()
  })

  it("dates the course sitemap for the sitemap index by the newest change to any page it lists", async () => {
    await db
      .update(video)
      .set({ updatedAt: new Date("2026-03-01T12:00:00.000Z") })
      .where(eq(video.id, IDS.VIDEO))

    await expect(coursePagesModified()).resolves.toBe("2026-03-01T12:00:00.000Z")
  })

  it("answers as XML that may be cached for an hour, and HEAD with the headers alone", async () => {
    const [get, head] = await Promise.all([requestSitemap(), requestSitemap({ method: HTTP.METHOD.HEAD })])

    for (const response of [get, head]) {
      expect(response.status).toBe(HTTP.STATUS.OK)
      expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8")
      expect(response.headers.get("cache-control")).toBe("public, max-age=3600")
    }

    await expect(head.text()).resolves.toBe("")
  })
})
