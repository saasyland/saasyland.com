import { createMemoryHistory } from "@tanstack/react-router"
import { eq, isNotNull } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { getLesson, lessonQuery } from "~/src/modules/lesson/use-cases/get-lesson"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

const COURSE_SLUG = "the-walkthrough"

const OPENINGS = [
  {
    name: "the lesson page",
    open: (lessonSlug: string) => executeQuery(lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug, locale: I18N.SUPPORTED_LOCALE.EN_US })),
  },
  { name: "the lesson's video", open: (lessonSlug: string) => executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug })) },
] as const

const signInOnlyInTheCookie = (userId: string): void => {
  const session = createAuthSessionFixture({ id: userId })

  vi.spyOn(auth.api, "getSession").mockImplementation((context) =>
    Promise.resolve(context?.query?.disableCookieCache === true ? createMissingAuthSessionResult() : session),
  )
}

const recordedLessons = async (): Promise<(string | null)[]> => {
  const rows = await db.select({ lessonId: license.openedLessonId }).from(license).where(isNotNull(license.lessonOpenedAt))

  return rows.map(({ lessonId }) => lessonId)
}

beforeEach(async () => {
  await seedCatalogue()
  await db.delete(license)
  await db.insert(license).values([
    { id: "licence-courses", polarCustomerId: "customer", tier: LICENSE.OFFERED_COURSE_TIER, userId: USERS.ENTITLED },
    { id: "licence-core", polarCustomerId: "customer", tier: LICENSE.TIER.CORE, userId: USERS.VISITOR },
  ])
})

describe.each(OPENINGS)("opening $name", ({ open }) => {
  it("records a paid lesson as the first use of the licence that unlocked it", async () => {
    signInAs({ id: USERS.ENTITLED })

    await open("billing")

    await expect(recordedLessons()).resolves.toStrictEqual([LESSON_IDS.PAID])
  })

  it.each([
    { name: "a free preview", slug: "boundaries" },
    { name: "a lesson for any account", slug: "sessions" },
  ])("records no use for $name, even for a holder of course access", async ({ slug }) => {
    signInAs({ id: USERS.ENTITLED })

    await open(slug)

    await expect(recordedLessons()).resolves.toStrictEqual([])
  })

  it("records no use when staff open a paid lesson with a licence that has no courses", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await open("billing")

    await expect(recordedLessons()).resolves.toStrictEqual([])
  })

  it("records no use when a visitor opens a free preview", async () => {
    signOut()

    await open("boundaries")

    await expect(recordedLessons()).resolves.toStrictEqual([])
  })
})

describe("a session that has ended in D1 while the cookie's signed copy still carries it", () => {
  it("opens a paid lesson locked and records no use", async () => {
    signInOnlyInTheCookie(USERS.ENTITLED)

    const { lesson } = await executeQuery(
      lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug: "billing", locale: I18N.SUPPORTED_LOCALE.EN_US }),
    )

    expect(lesson.locked).toBe(true)
    await expect(recordedLessons()).resolves.toStrictEqual([])
  })

  it("gets no stream for a paid lesson and records no use", async () => {
    signInOnlyInTheCookie(USERS.ENTITLED)

    await expect(executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug: "billing" }))).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED.code,
    )
    await expect(recordedLessons()).resolves.toStrictEqual([])
  })
})

describe("a locked lesson", () => {
  it("records no use when a paid lesson stays locked", async () => {
    signInAs({ id: USERS.VISITOR })

    const { lesson } = await executeQuery(
      lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug: "billing", locale: I18N.SUPPORTED_LOCALE.EN_US }),
    )

    expect(lesson.locked).toBe(true)
    await expect(recordedLessons()).resolves.toStrictEqual([])
  })
})

const LESSON_ROUTE = ROUTES.COURSES.LESSON

const preloadOf = (lessonSlug: string) =>
  getLesson({ data: { courseSlug: COURSE_SLUG, lessonSlug, locale: I18N.SUPPORTED_LOCALE.EN_US, preload: true } })

const routerAt = async (path: string) => {
  const router = getRouter()
  router.options.context.queryClient.setDefaultOptions({ queries: { retry: false } })
  router.update({ context: router.options.context, history: createMemoryHistory({ initialEntries: [path] }) })
  await router.load()

  return router
}

const open = async ({
  lessonSlug,
  router,
}: {
  readonly lessonSlug: string
  readonly router: ReturnType<typeof getRouter>
}): Promise<void> => {
  router.history.push(`${ROUTES.COURSES.INDEX}/${COURSE_SLUG}/${lessonSlug}`)
  await router.load()
}

const cachedPage = ({ lessonSlug, router }: { readonly lessonSlug: string; readonly router: ReturnType<typeof getRouter> }) =>
  router.options.context.queryClient.getQueryState(
    lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug, locale: I18N.SUPPORTED_LOCALE.EN_US }).queryKey,
  )

describe("a preload, which runs while a pointer rests on a link to a lesson", () => {
  it("withholds a paid lesson's stream and materials from a holder of course access and records no use", async () => {
    signInAs({ id: USERS.ENTITLED })
    await db.insert(lessonAttachment).values({
      id: "01960000-0000-7000-8000-00000000d103",
      kind: LESSON_ATTACHMENT.KIND.LINK,
      lessonId: LESSON_IDS.PAID,
      position: 1,
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Docs" },
      url: "/docs/features/courses",
    })

    const page = await preloadOf("billing")

    expect(page.withheld).toBe(true)
    expect(page).not.toHaveProperty("playback")
    expect(page.lesson.attachments.map(({ href }) => href)).toStrictEqual([undefined])
    await expect(recordedLessons()).resolves.toStrictEqual([])
  })

  it.each([
    { name: "a free preview to a holder of course access", role: AUTH.ROLE.CUSTOMER, slug: "boundaries", userId: USERS.ENTITLED },
    { name: "a paid lesson to staff without course access", role: AUTH.ROLE.ADMIN, slug: "billing", userId: USERS.VISITOR },
  ])("hands over $name whole, because opening it records nothing", async ({ role, slug, userId }) => {
    signInAs({ id: userId, role })

    const page = await preloadOf(slug)

    expect(page.withheld).toBe(false)
    expect(page.playback).toHaveProperty("src")
  })

  it("keeps a withheld paid lesson out of the cache, and the click that follows records the opening", async () => {
    signInAs({ id: USERS.ENTITLED })
    const router = await routerAt("/courses/the-walkthrough/boundaries")

    await router.preloadRoute({ params: { course: COURSE_SLUG, lesson: "billing" }, to: LESSON_ROUTE })

    expect(cachedPage({ lessonSlug: "billing", router })).toBeUndefined()
    await expect(recordedLessons()).resolves.toStrictEqual([])

    await open({ lessonSlug: "billing", router })

    await vi.waitFor(async () => {
      await expect(recordedLessons()).resolves.toStrictEqual([LESSON_IDS.PAID])
    })

    expect(cachedPage({ lessonSlug: "billing", router })).toMatchObject({ data: { withheld: false }, status: "success" })
  })

  it("caches a free lesson whole, so the click opens it without asking again", async () => {
    signInAs({ id: USERS.ENTITLED })
    const router = await routerAt("/courses/the-walkthrough/billing")
    await db.update(license).set({ lessonOpenedAt: null, openedLessonId: null }).where(eq(license.userId, USERS.ENTITLED))

    await router.preloadRoute({ params: { course: COURSE_SLUG, lesson: "boundaries" }, to: LESSON_ROUTE })
    await open({ lessonSlug: "boundaries", router })

    expect(router.state.location.pathname).toBe(`${ROUTES.COURSES.INDEX}/${COURSE_SLUG}/boundaries`)

    expect(cachedPage({ lessonSlug: "boundaries", router })).toMatchObject({ dataUpdateCount: 1, status: "success" })
    await expect(recordedLessons()).resolves.toStrictEqual([])
  })

  it("reuses a lesson the viewer already opened instead of asking for it again", async () => {
    signInAs({ id: USERS.ENTITLED })
    const router = await routerAt("/courses/the-walkthrough/billing")
    await open({ lessonSlug: "boundaries", router })

    await router.preloadRoute({ params: { course: COURSE_SLUG, lesson: "billing" }, to: LESSON_ROUTE })

    expect(cachedPage({ lessonSlug: "billing", router })).toMatchObject({ dataUpdateCount: 1, status: "success" })
    await expect(recordedLessons()).resolves.toStrictEqual([LESSON_IDS.PAID])
  })
})
