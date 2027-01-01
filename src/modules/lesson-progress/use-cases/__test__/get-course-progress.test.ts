import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { IDS, LESSON_IDS, USERS, recordProgress, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { course } from "~/src/modules/course/course.schema"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const COMPLETED_AT = new Date("2026-11-18T10:00:00.000Z")
const PUBLISHED_LESSONS = [LESSON_IDS.PREVIEW, LESSON_IDS.ACCOUNT, LESSON_IDS.PAID, LESSON_IDS.PAID_WITHOUT_VIDEO]

beforeEach(async () => {
  await seedCatalogue()
  await Array.fromAsync([...PUBLISHED_LESSONS, LESSON_IDS.DRAFT], (lessonId) =>
    recordProgress({ completedAt: COMPLETED_AT, lessonId, positionMs: 0, userId: USERS.ENTITLED }),
  )

  await recordProgress({ lessonId: LESSON_IDS.PREVIEW, positionMs: 30_000, userId: USERS.VISITOR })
  await recordProgress({ completedAt: COMPLETED_AT, lessonId: LESSON_IDS.ACCOUNT, positionMs: 0, userId: USERS.VISITOR })
  signInAs({ role: AUTH.ROLE.ADMIN })
})

describe("getCourseProgress", () => {
  it("counts each course's published lessons, its learners, those who finished it and the lessons they completed", async () => {
    const { learners, rows } = await executeQuery(courseProgressQuery)

    expect(learners).toBe(2)
    expect(
      rows.map(({ completedLessons, finished, id, learners: started, lessons }) => ({
        completedLessons,
        finished,
        id,
        learners: started,
        lessons,
      })),
    ).toStrictEqual([
      { completedLessons: 0, finished: 0, id: IDS.DRAFT_COURSE, learners: 0, lessons: 0 },
      { completedLessons: 5, finished: 1, id: IDS.COURSE, learners: 2, lessons: 4 },
      { completedLessons: 0, finished: 0, id: IDS.TUTORIAL, learners: 0, lessons: 0 },
    ])
    expect(rows[1]?.title).toStrictEqual({ [I18N.SUPPORTED_LOCALE.EN_US]: "The walkthrough", [I18N.SUPPORTED_LOCALE.PL_PL]: "Przewodnik" })
  })

  it("answers no courses and no learners before any course exists", async () => {
    await db.delete(course)

    await expect(executeQuery(courseProgressQuery)).resolves.toStrictEqual({ learners: 0, rows: [] })
  })

  it("rejects a caller without the permission to read courses", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(courseProgressQuery)).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(courseProgressQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})
