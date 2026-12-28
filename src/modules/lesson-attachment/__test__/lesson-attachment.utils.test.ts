import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import {
  attachmentContentType,
  attachmentFileName,
  attachmentFileNameOf,
  attachmentObjectKey,
  uploadEntries,
  uploadFormData,
} from "~/src/modules/lesson-attachment/lesson-attachment.utils"

const ATTACHMENT_ID = "0195a2b4-6c8d-7e9f-8a0b-00000000a0a1"

describe("attachment files", () => {
  it("serves the content type of an allowed extension, in any case", () => {
    expect(attachmentContentType("Slides.PDF")).toBe(LESSON_ATTACHMENT.FILE_TYPES.pdf)
    expect(attachmentContentType("starter.zip")).toBe(LESSON_ATTACHMENT.FILE_TYPES.zip)
    expect(attachmentContentType("notes.md")).toBe(LESSON_ATTACHMENT.FILE_TYPES.md)
  })

  it.each(["page.html", "script.js", "image.svg", "no-extension", "constructor", "archive.zip.exe"])("refuses %s", (fileName) => {
    expect(attachmentContentType(fileName)).toBeUndefined()
  })

  it("keeps file names to letters, digits, dots, hyphens and underscores", () => {
    expect(attachmentFileName("Żółć – notatki (v2).pdf")).toBe("Zo-c-notatki-v2.pdf")
    expect(attachmentFileName("../../etc/passwd.txt")).toBe("etc-passwd.txt")
    expect(attachmentFileName("start_here.md")).toBe("start_here.md")
  })

  it("shortens a long file name and keeps its extension", () => {
    const name = attachmentFileName(`${"a".repeat(LESSON_ATTACHMENT.FILE_NAME_MAX_LENGTH)}.pdf`)

    expect(name).toHaveLength(LESSON_ATTACHMENT.FILE_NAME_MAX_LENGTH)
    expect(name.endsWith(".pdf")).toBe(true)
  })

  it("keys every file under the attachments prefix and reads the file name back", () => {
    const key = attachmentObjectKey({ attachmentId: ATTACHMENT_ID, fileName: "slides.pdf" })

    expect(key).toBe(`${LESSON_ATTACHMENT.KEY_PREFIX}/${ATTACHMENT_ID}/slides.pdf`)
    expect(attachmentFileNameOf(key)).toBe("slides.pdf")
  })

  it("carries an upload as form data and reads it back", () => {
    const file = new File(["%PDF"], "slides.pdf")
    const form = uploadFormData({
      file,
      lessonId: "lesson",
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Slides", [I18N.SUPPORTED_LOCALE.PL_PL]: "Slajdy" },
    })

    expect(form.get(LESSON_ATTACHMENT.UPLOAD_FIELDS.FILE)).toBeInstanceOf(File)
    expect(
      uploadEntries({ form, locales: [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.PL_PL, I18N.SUPPORTED_LOCALE.DE_DE] }),
    ).toStrictEqual({
      file: form.get(LESSON_ATTACHMENT.UPLOAD_FIELDS.FILE),
      lessonId: "lesson",
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Slides", [I18N.SUPPORTED_LOCALE.PL_PL]: "Slajdy" },
    })
  })
})
