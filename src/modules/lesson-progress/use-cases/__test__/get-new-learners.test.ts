import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { LESSON_PROGRESS } from "~/src/modules/lesson-progress/lesson-progress.constants"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import type { LessonProgress } from "~/src/modules/lesson-progress/lesson-progress.types"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const NOW = new Date("2026-11-20T15:00:00.000Z")

const OTHER_USERS = {
  DRAFT_ONLY: "01960000-0000-7000-8000-0000000b0005",
  LONG_AGO: "01960000-0000-7000-8000-0000000b0006",
  NO_PROGRESS: "01960000-0000-7000-8000-0000000b0007",
} as const

const JOINED = [
  [USERS.ENTITLED, "2026-11-10T10:00:00.000Z"],
  [USERS.VISITOR, "2026-10-01T10:00:00.000Z"],
  [OTHER_USERS.DRAFT_ONLY, "2026-11-12T10:00:00.000Z"],
  [OTHER_USERS.NO_PROGRESS, "2026-11-12T10:00:00.000Z"],
  [OTHER_USERS.LONG_AGO, "2026-08-01T10:00:00.000Z"],
] as const

const saved = ({ lessonId, userId }: Pick<LessonProgress["insert"], "lessonId" | "userId">) => ({
  lessonId,
  positionMs: 0,
  updatedAt: NOW,
  userId,
})

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
  await seedCatalogue()
  await db.insert(user).values(Object.values(OTHER_USERS).map((id) => ({ email: `${id}@example.test`, id, name: "Learner" })))
  await Array.fromAsync(JOINED, ([id, joined]) =>
    db
      .update(user)
      .set({ createdAt: new Date(joined) })
      .where(eq(user.id, id)),
  )

  await db
    .insert(lessonProgress)
    .values([
      saved({ lessonId: LESSON_IDS.PREVIEW, userId: USERS.ENTITLED }),
      saved({ lessonId: LESSON_IDS.ACCOUNT, userId: USERS.VISITOR }),
      saved({ lessonId: LESSON_IDS.DRAFT, userId: OTHER_USERS.DRAFT_ONLY }),
      saved({ lessonId: LESSON_IDS.PREVIEW, userId: OTHER_USERS.LONG_AGO }),
    ])
  signInAs({ role: AUTH.ROLE.ADMIN })
})

describe("getNewLearners", () => {
  it("starts its query key with the module's prefix and keeps the type of each part", () => {
    const { queryKey } = newLearnersQuery()

    expectTypeOf(queryKey).items.not.toBeUnknown()

    expect(queryKey.slice(0, LESSON_PROGRESS.QUERY_KEYS.NEW_LEARNERS.length)).toStrictEqual(LESSON_PROGRESS.QUERY_KEYS.NEW_LEARNERS)
  })

  it("counts the accounts created in the period, and in the one before, that saved progress in a published lesson, whenever they saved it", async () => {
    await expect(executeQuery(newLearnersQuery({ period: TIME_SERIES.RANGE.LAST_30_DAYS }))).resolves.toStrictEqual({
      current: 1,
      previous: 1,
    })
  })

  it("compares the last 7 and 90 days with the days before them and reads the last 30 days by default", async () => {
    await expect(executeQuery(newLearnersQuery({ period: TIME_SERIES.RANGE.LAST_7_DAYS }))).resolves.toStrictEqual({
      current: 0,
      previous: 1,
    })
    await expect(executeQuery(newLearnersQuery({ period: TIME_SERIES.RANGE.LAST_90_DAYS }))).resolves.toStrictEqual({
      current: 2,
      previous: 1,
    })
    await expect(executeQuery(newLearnersQuery())).resolves.toStrictEqual({ current: 1, previous: 1 })
  })

  it("answers zero before anyone saved progress", async () => {
    await db.delete(lessonProgress)

    await expect(executeQuery(newLearnersQuery({ period: TIME_SERIES.RANGE.LAST_90_DAYS }))).resolves.toStrictEqual({
      current: 0,
      previous: 0,
    })
  })

  it("rejects a caller without the permission to read courses", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(newLearnersQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(newLearnersQuery())).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
