import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { IDS, LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { saveLessonProgressMutation } from "~/src/modules/lesson-progress/use-cases/save-lesson-progress"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { executeMutation, executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

vi.mock(import("~/src/modules/lesson/lesson.server"), async (importOriginal) => {
  const { withTestCourseAccess } = await import("~/src/modules/course/__test__/fixtures/course-access")

  return withTestCourseAccess(importOriginal)
})

const COURSE_SLUG = "the-walkthrough"

const playback = (lessonSlug: string) => executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug }))

beforeEach(async () => {
  await seedCatalogue()
})

describe("getLessonPlayback", () => {
  it("signs a free preview for a visitor", async () => {
    signOut()

    const sources = await playback("boundaries")

    expect(sources.src).toMatch(new RegExp(`^/media/[\\da-z]+\\.[\\da-f]{64}/${IDS.VIDEO}/master\\.m3u8$`, "u"))
    expect(sources.captions.map(({ locale }) => locale)).toStrictEqual([I18N.SUPPORTED_LOCALE.EN_US])
  })

  it("asks a visitor to sign in for an account lesson", async () => {
    signOut()

    await expect(playback("sessions")).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
  })

  it("lets any account watch an account lesson", async () => {
    signInAs({ id: USERS.VISITOR })

    await expect(playback("sessions")).resolves.toHaveProperty("src")
  })

  it("refuses a paid lesson to an account without course access", async () => {
    signInAs({ id: USERS.VISITOR })

    await expect(playback("billing")).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })

  it.each([
    { name: "an account an area grants course access", role: AUTH.ROLE.CUSTOMER, user: USERS.ENTITLED },
    { name: "staff", role: AUTH.ROLE.ADMIN, user: USERS.VISITOR },
  ])("signs a paid lesson for $name", async ({ role, user }) => {
    signInAs({ id: user, role })

    await expect(playback("billing")).resolves.toHaveProperty("src")
  })

  it.each([
    { name: "a lesson without a recording", slug: "coverage" },
    { name: "an unpublished lesson", slug: "unfinished" },
    { name: "a missing lesson", slug: "missing" },
  ])("reports $name as not found", async ({ slug }) => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(playback(slug)).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it("reports a lesson of an unpublished course as not found", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(lessonPlaybackQuery({ courseSlug: "unreleased", lessonSlug: "boundaries" }))).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })
})

const progressOf = async (lessonId: string) => {
  const rows = await db.select().from(lessonProgress)

  return rows.find((row) => row.lessonId === lessonId)
}

describe("saveLessonProgress", () => {
  it("records the position and keeps the first completion", async () => {
    signInAs({ id: USERS.VISITOR })

    await executeMutation({
      options: saveLessonProgressMutation,
      variables: { completed: false, lessonId: LESSON_IDS.ACCOUNT, positionMs: 30_000 },
    })

    await expect(progressOf(LESSON_IDS.ACCOUNT)).resolves.toMatchObject({ completedAt: null, positionMs: 30_000, userId: USERS.VISITOR })

    await executeMutation({
      options: saveLessonProgressMutation,
      variables: { completed: true, lessonId: LESSON_IDS.ACCOUNT, positionMs: 0 },
    })
    const completed = await progressOf(LESSON_IDS.ACCOUNT)

    expect(completed?.completedAt).toBeInstanceOf(Date)

    await expect(
      executeMutation({
        options: saveLessonProgressMutation,
        variables: { completed: false, lessonId: LESSON_IDS.ACCOUNT, positionMs: 5000 },
      }),
    ).resolves.toStrictEqual({
      completed: false,
      lessonId: LESSON_IDS.ACCOUNT,
    })
    await expect(progressOf(LESSON_IDS.ACCOUNT)).resolves.toMatchObject({ completedAt: completed?.completedAt, positionMs: 5000 })
  })

  it("requires an account", async () => {
    signOut()

    await expect(
      executeMutation({
        options: saveLessonProgressMutation,
        variables: { completed: false, lessonId: LESSON_IDS.PREVIEW, positionMs: 0 },
      }),
    ).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
  })

  it("refuses a lesson the viewer cannot watch", async () => {
    signInAs({ id: USERS.VISITOR })

    await expect(
      executeMutation({ options: saveLessonProgressMutation, variables: { completed: true, lessonId: LESSON_IDS.PAID, positionMs: 0 } }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
    await expect(progressOf(LESSON_IDS.PAID)).resolves.toBeUndefined()
  })

  it.each([LESSON_IDS.DRAFT, "missing"])("reports the lesson %s as not found", async (lessonId) => {
    signInAs({ id: USERS.ENTITLED })

    await expect(
      executeMutation({ options: saveLessonProgressMutation, variables: { completed: false, lessonId, positionMs: 0 } }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })
})
