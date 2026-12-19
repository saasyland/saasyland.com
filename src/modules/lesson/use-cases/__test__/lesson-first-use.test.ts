import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { TEST_COURSE_ACCESS } from "~/src/modules/course/__test__/fixtures/course-access"
import { LESSON_ATTACHMENT_KIND } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { getLesson, lessonQuery } from "~/src/modules/lesson/use-cases/get-lesson"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/modules/lesson/lesson.access"), async (importOriginal) => {
  const { withTestCourseAccess } = await import("~/src/modules/course/__test__/fixtures/course-access")

  return withTestCourseAccess(importOriginal)
})

const COURSE_SLUG = "the-walkthrough"

const [grant] = TEST_COURSE_ACCESS

const OPENINGS = [
  {
    name: "the lesson page",
    open: (lessonSlug: string) => executeQuery(lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug, locale: "en-US" })),
  },
  { name: "the lesson's video", open: (lessonSlug: string) => executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug })) },
] as const

const signIn = ({ role = ROLE_CODES.CUSTOMER, userId }: { readonly role?: string; readonly userId: string }): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role, userId }))
}

const signInOnlyInTheCookie = (userId: string): void => {
  const session = createAuthSessionFixture({ userId })

  vi.spyOn(auth.api, "getSession").mockImplementation((context) =>
    Promise.resolve(context?.query?.disableCookieCache === true ? createMissingAuthSessionResult() : session),
  )
}

beforeEach(async () => {
  await seedCatalogue()
  grant.recordUse.mockClear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe.each(OPENINGS)("opening $name", ({ open }) => {
  it("records a paid lesson as a use of the course access that unlocked it", async () => {
    signIn({ userId: USERS.ENTITLED })

    await open("billing")

    expect(grant.recordUse).toHaveBeenCalledExactlyOnceWith({ lessonId: LESSON_IDS.PAID, userId: USERS.ENTITLED })
  })

  it.each([
    { name: "a free preview", slug: "boundaries" },
    { name: "a lesson for any account", slug: "sessions" },
  ])("records no use for $name, even for a holder of course access", async ({ slug }) => {
    signIn({ userId: USERS.ENTITLED })

    await open(slug)

    expect(grant.recordUse).not.toHaveBeenCalled()
  })

  it("records no use when staff open a paid lesson without course access", async () => {
    signIn({ role: ROLE_CODES.ADMIN, userId: USERS.VISITOR })

    await open("billing")

    expect(grant.recordUse).not.toHaveBeenCalled()
  })

  it("records no use when a visitor opens a free preview", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(createMissingAuthSessionResult())

    await open("boundaries")

    expect(grant.recordUse).not.toHaveBeenCalled()
  })
})

describe("a session that has ended in D1 while the cookie's signed copy still carries it", () => {
  it("opens a paid lesson locked and records no use", async () => {
    signInOnlyInTheCookie(USERS.ENTITLED)

    const { lesson } = await executeQuery(lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug: "billing", locale: "en-US" }))

    expect(lesson.locked).toBe(true)
    expect(grant.recordUse).not.toHaveBeenCalled()
  })

  it("gets no stream for a paid lesson and records no use", async () => {
    signInOnlyInTheCookie(USERS.ENTITLED)

    await expect(executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug: "billing" }))).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED,
    )
    expect(grant.recordUse).not.toHaveBeenCalled()
  })
})

it("records no use when a paid lesson stays locked", async () => {
  signIn({ userId: USERS.VISITOR })

  const { lesson } = await executeQuery(lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug: "billing", locale: "en-US" }))

  expect(lesson.locked).toBe(true)
  expect(grant.recordUse).not.toHaveBeenCalled()
})

const LESSON_ROUTE = "/courses/$course/$lesson"

const preloadOf = (lessonSlug: string) => getLesson({ data: { courseSlug: COURSE_SLUG, lessonSlug, locale: "en-US", preload: true } })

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
  router.history.push(`${ROUTES.COURSES}/${COURSE_SLUG}/${lessonSlug}`)
  await router.load()
}

const cachedPage = ({ lessonSlug, router }: { readonly lessonSlug: string; readonly router: ReturnType<typeof getRouter> }) =>
  router.options.context.queryClient.getQueryState(lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug, locale: "en-US" }).queryKey)

describe("a preload, which runs while a pointer rests on a link to a lesson", () => {
  it("withholds a paid lesson's stream and materials from a holder of course access and records no use", async () => {
    signIn({ userId: USERS.ENTITLED })
    await db.insert(lessonAttachment).values({
      id: "01960000-0000-7000-8000-00000000d103",
      kind: LESSON_ATTACHMENT_KIND.LINK,
      lessonId: LESSON_IDS.PAID,
      position: 1,
      title: { "en-US": "Docs" },
      url: "/docs/features/courses",
    })

    const page = await preloadOf("billing")

    expect(page.withheld).toBe(true)
    expect(page).not.toHaveProperty("playback")
    expect(page.lesson.attachments.map(({ href }) => href)).toStrictEqual([undefined])
    expect(grant.recordUse).not.toHaveBeenCalled()
  })

  it.each([
    { name: "a free preview to a holder of course access", role: ROLE_CODES.CUSTOMER, slug: "boundaries", userId: USERS.ENTITLED },
    { name: "a paid lesson to staff without course access", role: ROLE_CODES.ADMIN, slug: "billing", userId: USERS.VISITOR },
  ])("hands over $name whole, because opening it records nothing", async ({ role, slug, userId }) => {
    signIn({ role, userId })

    const page = await preloadOf(slug)

    expect(page.withheld).toBe(false)
    expect(page.playback).toHaveProperty("src")
  })

  it("keeps a withheld paid lesson out of the cache, and the click that follows records the opening", async () => {
    signIn({ userId: USERS.ENTITLED })
    const router = await routerAt("/courses/the-walkthrough/boundaries")

    await router.preloadRoute({ params: { course: COURSE_SLUG, lesson: "billing" }, to: LESSON_ROUTE })

    expect(cachedPage({ lessonSlug: "billing", router })).toBeUndefined()
    expect(grant.recordUse).not.toHaveBeenCalled()

    await open({ lessonSlug: "billing", router })

    await vi.waitFor(() => {
      expect(grant.recordUse).toHaveBeenCalledExactlyOnceWith({ lessonId: LESSON_IDS.PAID, userId: USERS.ENTITLED })
    })
    expect(cachedPage({ lessonSlug: "billing", router })).toMatchObject({ data: { withheld: false }, status: "success" })
  })

  it("caches a free lesson whole, so the click opens it without asking again", async () => {
    signIn({ userId: USERS.ENTITLED })
    const router = await routerAt("/courses/the-walkthrough/billing")
    grant.recordUse.mockClear()

    await router.preloadRoute({ params: { course: COURSE_SLUG, lesson: "boundaries" }, to: LESSON_ROUTE })
    await open({ lessonSlug: "boundaries", router })

    expect(router.state.location.pathname).toBe(`${ROUTES.COURSES}/${COURSE_SLUG}/boundaries`)

    expect(cachedPage({ lessonSlug: "boundaries", router })).toMatchObject({ dataUpdateCount: 1, status: "success" })
    expect(grant.recordUse).not.toHaveBeenCalled()
  })

  it("reuses a lesson the viewer already opened instead of asking for it again", async () => {
    signIn({ userId: USERS.ENTITLED })
    const router = await routerAt("/courses/the-walkthrough/billing")
    await open({ lessonSlug: "boundaries", router })

    await router.preloadRoute({ params: { course: COURSE_SLUG, lesson: "billing" }, to: LESSON_ROUTE })

    expect(cachedPage({ lessonSlug: "billing", router })).toMatchObject({ dataUpdateCount: 1, status: "success" })
    expect(grant.recordUse).toHaveBeenCalledOnce()
  })
})
