import { asc, eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { IDS, LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import type { Course } from "~/src/modules/course/course.types"
import { reorderCurriculumMutation } from "~/src/modules/course/use-cases/reorder-curriculum"
import { lesson } from "~/src/modules/lesson/lesson.schema"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const MISSING_ID = "01960000-0000-7000-8000-00000000dead"

const MISSING_LESSON_ID = "01960000-0000-7000-8000-00000000beef"

const FIRST = { chapterId: IDS.CHAPTER_ONE, lessonIds: [LESSON_IDS.PREVIEW, LESSON_IDS.ACCOUNT] }

const SECOND = { chapterId: IDS.CHAPTER_TWO, lessonIds: [LESSON_IDS.PAID, LESSON_IDS.PAID_WITHOUT_VIDEO, LESSON_IDS.DRAFT] }

const CURRENT = [FIRST, SECOND]

const reorder = ({
  chapters,
  courseId = IDS.COURSE,
}: {
  readonly chapters: Course["reorderCurriculum"]["chapters"]
  readonly courseId?: string
}) => executeMutation({ options: reorderCurriculumMutation, variables: { chapters, courseId } })

const storedOrder = async () => {
  const [chapters, lessons] = await Promise.all([
    db.select({ id: chapter.id }).from(chapter).where(eq(chapter.courseId, IDS.COURSE)).orderBy(asc(chapter.position)),
    db
      .select({ chapterId: lesson.chapterId, id: lesson.id })
      .from(lesson)
      .where(eq(lesson.courseId, IDS.COURSE))
      .orderBy(asc(lesson.position)),
  ])

  return chapters.map(({ id }) => ({
    chapterId: id,
    lessonIds: lessons.filter((entry) => entry.chapterId === id).map((entry) => entry.id),
  }))
}

beforeEach(async () => {
  await seedCatalogue()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("reorderCurriculum", () => {
  it("moves a lesson into another chapter and renumbers both chapters", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: USERS.VISITOR })
    const order = [
      { chapterId: IDS.CHAPTER_ONE, lessonIds: [LESSON_IDS.PREVIEW, LESSON_IDS.PAID, LESSON_IDS.ACCOUNT] },
      { chapterId: IDS.CHAPTER_TWO, lessonIds: [LESSON_IDS.PAID_WITHOUT_VIDEO, LESSON_IDS.DRAFT] },
    ]

    await expect(reorder({ chapters: order })).resolves.toStrictEqual({ courseId: IDS.COURSE, moved: 4 })

    await expect(storedOrder()).resolves.toStrictEqual(order)
  })

  it("moves a chapter with its lessons and writes only what changed", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: USERS.VISITOR })
    const order = [SECOND, FIRST]

    await expect(reorder({ chapters: order })).resolves.toStrictEqual({ courseId: IDS.COURSE, moved: 2 })
    await expect(storedOrder()).resolves.toStrictEqual(order)
    await expect(reorder({ chapters: order })).resolves.toStrictEqual({ courseId: IDS.COURSE, moved: 0 })
  })

  it("saves an order that still names a chapter and a lesson that were deleted, without them", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: USERS.VISITOR })

    const chapters = [
      { chapterId: MISSING_ID, lessonIds: [MISSING_LESSON_ID] },
      { ...SECOND, lessonIds: [MISSING_ID, ...SECOND.lessonIds] },
      FIRST,
    ]

    await expect(reorder({ chapters })).resolves.toStrictEqual({ courseId: IDS.COURSE, moved: 2 })
    await expect(storedOrder()).resolves.toStrictEqual([SECOND, FIRST])
  })

  it.each([
    { chapters: [FIRST], name: "a chapter that is left out" },
    {
      chapters: [{ ...FIRST, lessonIds: [LESSON_IDS.PREVIEW] }, { chapterId: MISSING_ID, lessonIds: [LESSON_IDS.ACCOUNT] }, SECOND],
      name: "a lesson moved into a deleted chapter",
    },
    { chapters: [{ ...FIRST, lessonIds: [LESSON_IDS.PREVIEW] }, SECOND], name: "a lesson that is left out" },
    { chapters: [FIRST, { ...SECOND, lessonIds: [LESSON_IDS.PAID, LESSON_IDS.PAID, LESSON_IDS.DRAFT] }], name: "a lesson named twice" },
    {
      chapters: [FIRST, { ...SECOND, lessonIds: [LESSON_IDS.PAID, LESSON_IDS.PAID_WITHOUT_VIDEO, MISSING_ID] }],
      name: "a lesson of another course",
    },
  ])("refuses an order with $name, which means the curriculum changed elsewhere", async ({ chapters }) => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: USERS.VISITOR })

    await expect(reorder({ chapters })).rejects.toThrow(ERROR_CODES.CONFLICT)
    await expect(storedOrder()).resolves.toStrictEqual(CURRENT)
  })

  it("rejects a course without a curriculum", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: USERS.VISITOR })

    await expect(reorder({ chapters: CURRENT, courseId: MISSING_ID })).rejects.toThrow(ERROR_CODES.NOT_FOUND)
  })

  it("is for staff only", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER, userId: USERS.VISITOR })

    await expect(reorder({ chapters: CURRENT })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
