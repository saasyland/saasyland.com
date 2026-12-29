import { describe, expect, it } from "vite-plus/test"
import type * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { uploadFormData } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"

import { ROUTES } from "~/src/routes"

const LESSON_ID = "0195a2b4-6c8d-7e9f-8a0b-00000000c001"
const TITLE = { [I18N.SUPPORTED_LOCALE.EN_US]: "Slides" }

const firstMessage = ({ error }: zod.ZodSafeParseResult<unknown>) => error?.issues[0]?.message

describe("link attachments", () => {
  it.each([ROUTES.DOCS.INDEX, ROUTES.DOCS.GETTING_STARTED, "/docs/features/courses#data-model", "https://github.com/saasyland/cli"])(
    "accepts %s",
    (url) => {
      expect(lessonAttachmentZodSchemas.createLessonAttachment.parse({ lessonId: LESSON_ID, title: TITLE, url })).toStrictEqual({
        lessonId: LESSON_ID,
        title: TITLE,
        url,
      })
    },
  )

  it.each([
    "http://example.com",
    "ftp://example.com/notes.md",
    ROUTES.ADMIN.INDEX,
    "//evil.example",
    "/docs/../admin",
    "docs/getting-started",
    `https://example.com/${"a".repeat(LESSON_ATTACHMENT.URL_MAX_LENGTH)}`,
  ])("refuses %s", (url) => {
    expect(firstMessage(lessonAttachmentZodSchemas.createLessonAttachment.safeParse({ lessonId: LESSON_ID, title: TITLE, url }))).toBe(
      "urlInvalid",
    )
  })
})

describe("file uploads", () => {
  it("reads the file, the lesson and the title from form data and names the file safely", () => {
    const file = new File(["%PDF"], "My Slides.pdf")

    const upload = lessonAttachmentZodSchemas.uploadLessonAttachment.parse(
      uploadFormData({ file, lessonId: LESSON_ID, title: { ...TITLE, [I18N.SUPPORTED_LOCALE.PL_PL]: "Slajdy" } }),
    )

    expect(upload.file.file).toBe(file)
    expect(upload).toStrictEqual({
      file: { contentType: LESSON_ATTACHMENT.FILE_TYPES.pdf, file, fileName: "My-Slides.pdf" },
      lessonId: LESSON_ID,
      title: { ...TITLE, [I18N.SUPPORTED_LOCALE.PL_PL]: "Slajdy" },
    })
  })

  it.each([
    { file: new File([], "empty.pdf"), message: "fileRequired" },
    { file: new File(["x"], "page.html"), message: "fileTypeUnsupported" },
    {
      file: new File([new Uint8Array(LESSON_ATTACHMENT.MAX_MEGABYTES * FILE_SIZE.BYTES_PER_MEGABYTE + 1)], "huge.zip"),
      message: "fileTooLarge",
    },
  ])("refuses $file.name with $message", ({ file, message }) => {
    const form = uploadFormData({ file, lessonId: LESSON_ID, title: TITLE })

    expect(firstMessage(lessonAttachmentZodSchemas.uploadLessonAttachment.safeParse(form))).toBe(message)
  })

  it("requires a file and refuses anything but form data", () => {
    const form = new FormData()
    form.set("lessonId", LESSON_ID)
    form.set("title.en-US", "Slides")

    expect(firstMessage(lessonAttachmentZodSchemas.uploadLessonAttachment.safeParse(form))).toBe("fileRequired")
    expect(lessonAttachmentZodSchemas.uploadLessonAttachment.safeParse({ lessonId: LESSON_ID }).success).toBe(false)
  })
})
