import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { SEO } from "~/src/modules/_core/constants/seo"
import type { Testing } from "~/src/modules/_core/types/testing"
import { IDS, LESSON_IDS, USERS, makeTextLesson, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lessonQuery } from "~/src/modules/lesson/use-cases/get-lesson"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { COURSE_PATH, COURSE_SLUG, PLAYBACK } from "~/src/routes/__test__/data/course-pages"

import { buildTitle } from "~/src/lib/seo/seo"
import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import notFoundMessages from "~/messages/en-US/errors.not-found.json"
import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const COVER = `covers/${IDS.COURSE}/0195a2b4-6c8d-7e9f-8a0b-00000000c0e1.webp`

const LESSON_PATH = `${COURSE_PATH}/boundaries`

const PLAYBACK_KEY = lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug: "boundaries" }).queryKey

const openLast = async (options: Testing["page"]) => {
  const router = await openPage(options)
  const { meta, status } = leafMatch(router)

  return { meta, queryClient: router.options.context.queryClient, status }
}

const addCover = () => db.update(course).set({ cover: COVER }).where(eq(course.id, IDS.COURSE))

beforeEach(seedCatalogue)

describe("the head of the course pages", () => {
  it("keeps the catalogue out of search results while no course is published", async () => {
    await db.update(course).set({ status: COURSE.STATUS.DRAFT })

    const { meta } = await openLast({ path: ROUTES.COURSES.INDEX })

    expect(meta).toContainEqual({ content: SEO.ROBOTS.NOINDEX, name: "robots" })
  })

  it("leaves the catalogue to search engines once a course is published", async () => {
    const { meta, status } = await openLast({ path: ROUTES.COURSES.INDEX })

    expect(status).toBe("success")
    expect(meta).not.toContainEqual(expect.objectContaining({ name: "robots" }))
  })

  it("titles and describes a course's page after the course, at its own address", async () => {
    const { meta } = await openLast({ path: COURSE_PATH })

    expect(meta).toContainEqual({ title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: "The walkthrough" }) })
    expect(meta).toContainEqual({ content: "How it works.", name: "description" })
    expect(meta).toContainEqual({ content: `${APP_URL}${COURSE_PATH}`, property: "og:url" })
  })

  it("titles and describes a lesson's page after the lesson and its course, at its own address", async () => {
    const { meta } = await openLast({ path: LESSON_PATH })

    expect(meta).toContainEqual({ title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: "Boundaries · The walkthrough" }) })
    expect(meta).toContainEqual({ content: "Start here.", name: "description" })
    expect(meta).toContainEqual({ content: `${APP_URL}${LESSON_PATH}`, property: "og:url" })
  })

  it("shares the course's cover as its link preview image", async () => {
    await addCover()

    const { meta } = await openLast({ path: COURSE_PATH })

    expect(meta).toContainEqual({ content: `${APP_URL}/media/${COVER}`, property: "og:image" })
    expect(meta).toContainEqual({ content: "image/webp", property: "og:image:type" })
    expect(meta).toContainEqual({ content: "The walkthrough", property: "og:image:alt" })
  })

  it.each([
    { robots: [], slug: "boundaries" },
    { robots: [SEO.ROBOTS.NOINDEX], slug: "sessions" },
    { robots: [SEO.ROBOTS.NOINDEX], slug: "billing" },
    { robots: [SEO.ROBOTS.NOINDEX], slug: "coverage" },
  ])("keeps the lesson $slug out of search results unless a signed-out visitor may watch it: $robots", async ({ robots, slug }) => {
    await addCover()

    const { meta = [] } = await openLast({ path: `${COURSE_PATH}/${slug}` })

    expect(meta.filter((tag) => tag?.name === "robots").map((tag) => tag?.content)).toStrictEqual(robots)
    expect(meta).toContainEqual({ content: `${APP_URL}/media/${COVER}`, property: "og:image" })
  })

  it.each([
    "/courses/missing",
    "/courses/unreleased",
    "/courses/the-walkthrough/missing",
    ROUTES.COURSES.COURSE,
    "/courses/Not.A.Slug",
    "/courses/the-walkthrough/$lesson",
    "/courses/Not.A.Slug/boundaries",
  ])("answers %s with the not-found page, titled and kept out of search results", async (path) => {
    const { meta, status } = await openLast({ path })

    expect(status).toBe("notFound")
    expect(meta).toContainEqual({ title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: notFoundMessages.metadata.title }) })
    expect(meta).toContainEqual({ content: SEO.ROBOTS.NOINDEX, name: "robots" })
  })

  it.each([COURSE_PATH, LESSON_PATH])("keeps the address of %s when its course fails to load", async (path) => {
    const { meta, status } = await openLast({
      path,

      seed: () => {
        vi.spyOn(auth.api, "getSession").mockRejectedValue(new Error("The session store is unavailable"))
      },
    })

    expect(status).toBe("error")
    expect(meta).toContainEqual({ content: `${APP_URL}${path}`, property: "og:url" })
  })
})

describe("the lesson's stream", () => {
  it("comes with the lesson, so the page asks for nothing more", async () => {
    const { queryClient } = await openLast({ path: LESSON_PATH })
    const lessonInput = { courseSlug: COURSE_SLUG, lessonSlug: "boundaries", locale: I18N.DEFAULT_LOCALE }
    const page = queryClient.getQueryData(lessonQuery(lessonInput).queryKey)

    expect(page?.playback).toHaveProperty("src")
    expect(queryClient.getQueryData(PLAYBACK_KEY)).toBe(page?.playback)
    expect(queryClient.getQueryState(PLAYBACK_KEY)).toMatchObject({ dataUpdateCount: 0, fetchStatus: "idle", status: "success" })
  })

  it("does not replace a stream the viewer already holds", async () => {
    const { queryClient, status } = await openLast({
      path: LESSON_PATH,

      seed: (client) => {
        client.setQueryData(PLAYBACK_KEY, PLAYBACK)
      },
    })

    expect(status).toBe("success")
    expect(queryClient.getQueryData(PLAYBACK_KEY)).toBe(PLAYBACK)
  })

  it("is not signed for a text lesson", async () => {
    await makeTextLesson(LESSON_IDS.PREVIEW)

    const { queryClient, status } = await openLast({ path: LESSON_PATH })

    expect(status).toBe("success")
    expect(queryClient.getQueryCache().findAll({ queryKey: LESSON.QUERY_KEYS.PLAYBACK })).toStrictEqual([])
  })

  it.each([
    { name: "a locked lesson", role: AUTH.ROLE.CUSTOMER, slug: "billing" },
    { name: "a lesson without a recording", role: AUTH.ROLE.ADMIN, slug: "coverage" },
  ])("is not signed for $name", async ({ role, slug }) => {
    const { queryClient, status } = await openLast({ account: { id: USERS.VISITOR, role }, path: `${COURSE_PATH}/${slug}` })

    expect(status).toBe("success")
    expect(queryClient.getQueryCache().findAll({ queryKey: LESSON.QUERY_KEYS.PLAYBACK })).toStrictEqual([])
  })
})
