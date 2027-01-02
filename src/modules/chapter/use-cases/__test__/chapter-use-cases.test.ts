import { asc, eq } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { createChapterMutation } from "~/src/modules/chapter/use-cases/create-chapter"
import { deleteChapterMutation } from "~/src/modules/chapter/use-cases/delete-chapter"
import { updateChapterMutation } from "~/src/modules/chapter/use-cases/update-chapter"
import { IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { lesson } from "~/src/modules/lesson/lesson.schema"

import { watchStatements } from "~/src/lib/testing/lib/d1"
import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const SUMMARY = { [I18N.SUPPORTED_LOCALE.EN_US]: "Ship the first release.", [I18N.SUPPORTED_LOCALE.PL_PL]: "Wydaj pierwszą wersję." }
const MISSING_ID = "01960000-0000-7000-8000-00000000dead"
const TITLE = { [I18N.SUPPORTED_LOCALE.EN_US]: "Third", [I18N.SUPPORTED_LOCALE.PL_PL]: "Trzeci" }

const chapterOrder = async (courseId: string): Promise<string[]> => {
  const rows = await db.select({ id: chapter.id }).from(chapter).where(eq(chapter.courseId, courseId)).orderBy(asc(chapter.position))

  return rows.map(({ id }) => id)
}

beforeEach(async () => {
  await seedCatalogue()
})

describe("createChapter", () => {
  it("adds the chapter after the course's last one", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const { id } = await executeMutation({ options: createChapterMutation, variables: { courseId: IDS.COURSE, summary: {}, title: TITLE } })

    await expect(chapterOrder(IDS.COURSE)).resolves.toStrictEqual([IDS.CHAPTER_ONE, IDS.CHAPTER_TWO, id])
  })

  it("starts a course's curriculum at the first position", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const { id } = await executeMutation({
      options: createChapterMutation,
      variables: { courseId: IDS.TUTORIAL, summary: {}, title: TITLE },
    })

    await expect(db.select({ position: chapter.position }).from(chapter).where(eq(chapter.id, id))).resolves.toStrictEqual([
      { position: 1 },
    ])
  })

  it("looks for the course and its chapters in one batch, and writes nothing for a missing course", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const sent = watchStatements()

    await expect(
      executeMutation({ options: createChapterMutation, variables: { courseId: MISSING_ID, summary: {}, title: TITLE } }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    expect(sent()).toStrictEqual({ alone: 0, batches: [2] })
  })

  it("is for staff only", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(
      executeMutation({ options: createChapterMutation, variables: { courseId: IDS.COURSE, summary: {}, title: TITLE } }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("updateChapter", () => {
  it("renames the chapter and changes its summary", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await executeMutation({ options: updateChapterMutation, variables: { chapterId: IDS.CHAPTER_TWO, summary: SUMMARY, title: TITLE } })

    await expect(
      db.select({ summary: chapter.summary, title: chapter.title }).from(chapter).where(eq(chapter.id, IDS.CHAPTER_TWO)),
    ).resolves.toStrictEqual([{ summary: SUMMARY, title: TITLE }])
  })

  it("keeps a summary optional and trims it", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const { id } = await executeMutation({
      options: createChapterMutation,
      variables: { courseId: IDS.COURSE, summary: { [I18N.SUPPORTED_LOCALE.PL_PL]: " Wstęp " }, title: TITLE },
    })

    await expect(db.select({ summary: chapter.summary }).from(chapter).where(eq(chapter.id, id))).resolves.toStrictEqual([
      { summary: { [I18N.SUPPORTED_LOCALE.PL_PL]: "Wstęp" } },
    ])
  })

  it("rejects a missing chapter", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(
      executeMutation({ options: updateChapterMutation, variables: { chapterId: MISSING_ID, summary: {}, title: TITLE } }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })
})

describe("deleteChapter", () => {
  it("removes the chapter with its lessons", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await executeMutation({ options: deleteChapterMutation, variables: { chapterId: IDS.CHAPTER_ONE } })

    await expect(chapterOrder(IDS.COURSE)).resolves.toStrictEqual([IDS.CHAPTER_TWO])
    await expect(db.select().from(lesson).where(eq(lesson.chapterId, IDS.CHAPTER_ONE))).resolves.toHaveLength(0)
  })

  it("rejects a missing chapter", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: deleteChapterMutation, variables: { chapterId: MISSING_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })
})
