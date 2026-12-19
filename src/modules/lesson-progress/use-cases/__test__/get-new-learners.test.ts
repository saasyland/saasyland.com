import { eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { LESSON_PROGRESS_QUERY_KEYS } from "~/src/modules/lesson-progress/lesson-progress.constants"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { user } from "~/src/modules/user/user.schema"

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

const saved = ({ lessonId, userId }: { readonly lessonId: string; readonly userId: string }) => ({
  lessonId,
  positionMs: 0,
  updatedAt: NOW,
  userId,
})

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
  await seedCatalogue()
  await db.insert(user).values(Object.values(OTHER_USERS).map((id) => ({ email: `${id}@example.test`, id, name: "Learner" })))
  for (const [id, joined] of JOINED) {
    await db
      .update(user)
      .set({ createdAt: new Date(joined) })
      .where(eq(user.id, id))
  }

  await db
    .insert(lessonProgress)
    .values([
      saved({ lessonId: LESSON_IDS.PREVIEW, userId: USERS.ENTITLED }),
      saved({ lessonId: LESSON_IDS.ACCOUNT, userId: USERS.VISITOR }),
      saved({ lessonId: LESSON_IDS.DRAFT, userId: OTHER_USERS.DRAFT_ONLY }),
      saved({ lessonId: LESSON_IDS.PREVIEW, userId: OTHER_USERS.LONG_AGO }),
    ])
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("get-new-learners", () => {
  it("starts its query key with the module's prefix and keeps the type of each part", () => {
    const { queryKey } = newLearnersQuery()

    expectTypeOf(queryKey).items.not.toBeUnknown()
    expect(queryKey.slice(0, LESSON_PROGRESS_QUERY_KEYS.NEW_LEARNERS.length)).toStrictEqual(LESSON_PROGRESS_QUERY_KEYS.NEW_LEARNERS)
  })

  it("counts the accounts created in the period, and in the one before, that saved progress in a published lesson, whenever they saved it", async () => {
    await expect(executeQuery(newLearnersQuery({ period: TIME_RANGE.LAST_30_DAYS }))).resolves.toStrictEqual({ current: 1, previous: 1 })
  })

  it("compares the last 7 and 90 days with the days before them and reads the last 30 days by default", async () => {
    await expect(executeQuery(newLearnersQuery({ period: TIME_RANGE.LAST_7_DAYS }))).resolves.toStrictEqual({ current: 0, previous: 1 })
    await expect(executeQuery(newLearnersQuery({ period: TIME_RANGE.LAST_90_DAYS }))).resolves.toStrictEqual({ current: 2, previous: 1 })
    await expect(executeQuery(newLearnersQuery())).resolves.toStrictEqual({ current: 1, previous: 1 })
  })

  it("answers zero before anyone saved progress", async () => {
    await db.delete(lessonProgress)

    await expect(executeQuery(newLearnersQuery({ period: TIME_RANGE.LAST_90_DAYS }))).resolves.toStrictEqual({ current: 0, previous: 0 })
  })

  it("rejects a caller without the permission to read courses", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))

    await expect(executeQuery(newLearnersQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(newLearnersQuery())).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
