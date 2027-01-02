import { env } from "cloudflare:workers"

import { asc, eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { deleteChapterMutation } from "~/src/modules/chapter/use-cases/delete-chapter"
import { IDS, LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { deleteCoursesMutation } from "~/src/modules/course/use-cases/delete-courses"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { attachmentObjectKey, uploadFormData } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { createLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/create-lesson-attachment"
import { deleteLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/delete-lesson-attachment"
import { reorderLessonAttachmentsMutation } from "~/src/modules/lesson-attachment/use-cases/reorder-lesson-attachments"
import { updateLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/update-lesson-attachment"
import { uploadLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/upload-lesson-attachment"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { deleteLessonMutation } from "~/src/modules/lesson/use-cases/delete-lesson"

import { watchStatements } from "~/src/lib/testing/lib/d1"
import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

import { ROUTES } from "~/src/routes"

const MISSING_ID = "01960000-0000-7000-8000-00000000dead"
const TITLE = { [I18N.SUPPORTED_LOCALE.EN_US]: "Slides", [I18N.SUPPORTED_LOCALE.PL_PL]: "Slajdy" }
const PDF = "%PDF-1.7"

const upload = ({ lessonId, name = "Lesson slides.pdf" }: { readonly lessonId: Lesson["select"]["id"]; readonly name?: string }) =>
  executeMutation({
    options: uploadLessonAttachmentMutation,
    variables: uploadFormData({ file: new File([PDF], name), lessonId, title: TITLE }),
  })

const addLink = ({ lessonId, url = "/docs/features/courses" }: { readonly lessonId: Lesson["select"]["id"]; readonly url?: string }) =>
  executeMutation({
    options: createLessonAttachmentMutation,
    variables: { lessonId, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Docs" }, url },
  })

const reorder = (variables: LessonAttachment["reorderLessonAttachments"]) =>
  executeMutation({ options: reorderLessonAttachmentsMutation, variables })

const attachmentRow = async (attachmentId: string) => {
  const [row] = await db.select().from(lessonAttachment).where(eq(lessonAttachment.id, attachmentId))

  return row
}

const storedText = async (key: string): Promise<string | null> => {
  const object = await env.MEDIA.get(key)

  return object && new Response(object.body).text()
}

const attachmentOrder = async (lessonId: string): Promise<string[]> => {
  const rows = await db
    .select({ id: lessonAttachment.id })
    .from(lessonAttachment)
    .where(eq(lessonAttachment.lessonId, lessonId))
    .orderBy(asc(lessonAttachment.position))

  return rows.map(({ id }) => id)
}

beforeEach(async () => {
  await seedCatalogue()
})

describe("uploadLessonAttachment", () => {
  it("stores the file in R2 under the attachments prefix and records it after the lesson's other materials", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await addLink({ lessonId: LESSON_IDS.PAID })

    const { id } = await upload({ lessonId: LESSON_IDS.PAID })
    const objectKey = attachmentObjectKey({ attachmentId: id, fileName: "Lesson-slides.pdf" })

    await expect(attachmentRow(id)).resolves.toMatchObject({
      contentType: LESSON_ATTACHMENT.FILE_TYPES.pdf,
      kind: LESSON_ATTACHMENT.KIND.FILE,
      lessonId: LESSON_IDS.PAID,
      objectKey,
      position: 2,
      sizeBytes: PDF.length,
      title: TITLE,
      url: null,
    })
    await expect(storedText(objectKey)).resolves.toBe(PDF)
  })

  it("refuses a file type it would never serve and stores nothing", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const put = vi.spyOn(env.MEDIA, "put")

    await expect(upload({ lessonId: LESSON_IDS.PAID, name: "page.html" })).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
    expect(put).not.toHaveBeenCalled()
  })

  it("counts the call, looks for the lesson and its materials in one batch, and stores nothing for a missing lesson", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const put = vi.spyOn(env.MEDIA, "put")
    const sent = watchStatements()

    await expect(upload({ lessonId: MISSING_ID })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    expect(sent()).toStrictEqual({ alone: 0, batches: [expect.any(Number), 2] })
    expect(put).not.toHaveBeenCalled()
  })

  it("keeps no record when the file cannot be stored", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    vi.spyOn(console, "error").mockReturnValue()
    vi.spyOn(env.MEDIA, "put").mockRejectedValueOnce(new Error("R2 is unavailable"))

    await expect(upload({ lessonId: LESSON_IDS.PAID })).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR.code)
    await expect(attachmentOrder(LESSON_IDS.PAID)).resolves.toStrictEqual([])
  })

  it("limits how often one address uploads", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await Array.fromAsync({ length: LESSON_ATTACHMENT.UPLOAD_RATE_LIMIT.max }, () => upload({ lessonId: LESSON_IDS.PAID }))

    await expect(upload({ lessonId: LESSON_IDS.PAID })).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS.code)
  })

  it("requires the course update permission", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(upload({ lessonId: LESSON_IDS.PAID })).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("createLessonAttachment", () => {
  it("adds a link to a docs page or an https address", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const { id } = await addLink({ lessonId: LESSON_IDS.PREVIEW, url: "https://github.com/saasyland/cli" })

    await expect(attachmentRow(id)).resolves.toMatchObject({
      contentType: null,
      kind: LESSON_ATTACHMENT.KIND.LINK,
      objectKey: null,
      position: 1,
      sizeBytes: null,
      url: "https://github.com/saasyland/cli",
    })
  })

  it("refuses another scheme", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(addLink({ lessonId: LESSON_IDS.PREVIEW, url: "http://example.com" })).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
  })

  it("looks for the lesson and its materials in one batch, and writes nothing for a missing lesson", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const sent = watchStatements()

    await expect(addLink({ lessonId: MISSING_ID })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    expect(sent()).toStrictEqual({ alone: 0, batches: [2] })
  })
})

describe("updateLessonAttachment", () => {
  it("renames a file and changes a link's address", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const file = await upload({ lessonId: LESSON_IDS.PAID })
    const link = await addLink({ lessonId: LESSON_IDS.PAID })

    await executeMutation({
      options: updateLessonAttachmentMutation,
      variables: { attachmentId: file.id, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Deck" } },
    })
    await executeMutation({
      options: updateLessonAttachmentMutation,
      variables: { attachmentId: link.id, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Guide" }, url: ROUTES.DOCS.INDEX },
    })

    await expect(attachmentRow(file.id)).resolves.toMatchObject({ title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Deck" }, url: null })
    await expect(attachmentRow(link.id)).resolves.toMatchObject({
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Guide" },
      url: ROUTES.DOCS.INDEX,
    })
  })

  it("refuses an address for a file and reports a missing attachment", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const file = await upload({ lessonId: LESSON_IDS.PAID })

    await expect(
      executeMutation({
        options: updateLessonAttachmentMutation,
        variables: { attachmentId: file.id, title: TITLE, url: ROUTES.DOCS.INDEX },
      }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    await expect(
      executeMutation({ options: updateLessonAttachmentMutation, variables: { attachmentId: MISSING_ID, title: TITLE } }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })
})

describe("reorderLessonAttachments", () => {
  it("saves the order of a lesson's materials and keeps one that is saved already", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const first = await addLink({ lessonId: LESSON_IDS.PAID })
    const second = await upload({ lessonId: LESSON_IDS.PAID })
    const third = await addLink({ lessonId: LESSON_IDS.PAID })
    const order = [third.id, first.id, second.id]

    await reorder({ attachmentIds: order, lessonId: LESSON_IDS.PAID })

    await expect(attachmentOrder(LESSON_IDS.PAID)).resolves.toStrictEqual(order)

    await reorder({ attachmentIds: order, lessonId: LESSON_IDS.PAID })

    await expect(attachmentOrder(LESSON_IDS.PAID)).resolves.toStrictEqual(order)
  })

  it("leaves out a material that was deleted and keeps one the order does not name at the end", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const deleted = await addLink({ lessonId: LESSON_IDS.PAID })
    const second = await addLink({ lessonId: LESSON_IDS.PAID })
    const third = await addLink({ lessonId: LESSON_IDS.PAID })
    const added = await addLink({ lessonId: LESSON_IDS.PAID })
    await executeMutation({ options: deleteLessonAttachmentMutation, variables: { attachmentId: deleted.id } })

    await reorder({ attachmentIds: [deleted.id, third.id, second.id], lessonId: LESSON_IDS.PAID })

    await expect(attachmentOrder(LESSON_IDS.PAID)).resolves.toStrictEqual([third.id, second.id, added.id])
  })

  it("reports a lesson without materials", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(reorder({ attachmentIds: [MISSING_ID], lessonId: LESSON_IDS.PAID })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })
})

describe("deleting materials", () => {
  it("deletes a file's record and its object, and a link's record", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const file = await upload({ lessonId: LESSON_IDS.PAID })
    const link = await addLink({ lessonId: LESSON_IDS.PAID })
    const objectKey = attachmentObjectKey({ attachmentId: file.id, fileName: "Lesson-slides.pdf" })

    await executeMutation({ options: deleteLessonAttachmentMutation, variables: { attachmentId: file.id } })
    await executeMutation({ options: deleteLessonAttachmentMutation, variables: { attachmentId: link.id } })

    await expect(attachmentRow(file.id)).resolves.toBeUndefined()
    await expect(attachmentRow(link.id)).resolves.toBeUndefined()
    await expect(storedText(objectKey)).resolves.toBeNull()
    await expect(executeMutation({ options: deleteLessonAttachmentMutation, variables: { attachmentId: file.id } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })

  it.each([
    {
      name: "lesson",
      otherFile: PDF,
      remove: () => executeMutation({ options: deleteLessonMutation, variables: { lessonId: LESSON_IDS.PAID } }),
    },
    {
      name: "chapter",
      otherFile: PDF,
      remove: () => executeMutation({ options: deleteChapterMutation, variables: { chapterId: IDS.CHAPTER_TWO } }),
    },
    {
      name: "course",
      otherFile: null,
      remove: () => executeMutation({ options: deleteCoursesMutation, variables: { courseIds: [IDS.COURSE] } }),
    },
  ])("deletes the uploaded files of a deleted $name and keeps the others", async ({ otherFile, remove }) => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const doomed = await upload({ lessonId: LESSON_IDS.PAID })
    await addLink({ lessonId: LESSON_IDS.PAID })
    const other = await executeMutation({
      options: uploadLessonAttachmentMutation,
      variables: uploadFormData({ file: new File([PDF], "other.pdf"), lessonId: LESSON_IDS.PREVIEW, title: TITLE }),
    })

    await remove()

    await expect(storedText(attachmentObjectKey({ attachmentId: doomed.id, fileName: "Lesson-slides.pdf" }))).resolves.toBeNull()
    await expect(attachmentRow(doomed.id)).resolves.toBeUndefined()
    await expect(storedText(attachmentObjectKey({ attachmentId: other.id, fileName: "other.pdf" }))).resolves.toBe(otherFile)
    expect(Boolean(await attachmentRow(other.id))).toBe(Boolean(otherFile))
  })
})
