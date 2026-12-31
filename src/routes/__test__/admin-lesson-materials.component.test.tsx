import { screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { COURSE } from "~/src/modules/course/course.constants"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { createLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/create-lesson-attachment"
import { deleteLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/delete-lesson-attachment"
import { updateLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/update-lesson-attachment"
import { uploadLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/upload-lesson-attachment"

import { fileInput } from "~/src/lib/testing/lib/file-input"
import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"

import {
  EDITED_LESSON,
  FILE,
  LESSON_PATH,
  LINK,
  editorWithLesson,
} from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-editor"
import { fillPolishInPanel, renderAdminCourses } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-pages"

import validations from "~/messages/en-US/course.validations.json"
import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import { ROUTES } from "~/src/routes"

const renderMaterials = () => renderAdminCourses({ editor: editorWithLesson({ video: null }), path: LESSON_PATH })

const openMaterialMenu = async ({
  item,
  title,
  user,
}: Pick<Awaited<ReturnType<typeof renderMaterials>>, "user"> & { readonly item: string; readonly title: string }): Promise<void> => {
  await user.click(screen.getByRole("button", { name: `Actions for ${title}` }))
  await user.click(await screen.findByRole("menuitem", { name: item }))
}

const uploadedForm = (): FormData => {
  const [upload] = vi.mocked(present(uploadLessonAttachmentMutation.mutationFn)).mock.calls
  const [form] = present(upload)

  return form
}

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(createLessonAttachmentMutation, "mutationFn").mockResolvedValue({ id: "attachment-new" })
  vi.spyOn(uploadLessonAttachmentMutation, "mutationFn").mockResolvedValue({ id: "attachment-upload" })
  vi.spyOn(updateLessonAttachmentMutation, "mutationFn").mockResolvedValue({ id: FILE.id })
  vi.spyOn(deleteLessonAttachmentMutation, "mutationFn").mockResolvedValue({ id: FILE.id })
})

describe("new lesson materials", () => {
  it("says when a lesson has no materials", async () => {
    await renderAdminCourses({ editor: editorWithLesson({ attachments: [], video: null }), path: LESSON_PATH })

    expect(screen.getByText(labels.materials.empty)).toBeVisible()
  })

  it("uploads a file with a title after checking that one is chosen", async () => {
    const { user } = await renderMaterials()

    await user.click(screen.getByRole("button", { name: labels.materials.uploadFile }))
    const dialog = within(await screen.findByRole("dialog"))
    await fill({ field: dialog.getByLabelText(labels.materials.titleLabel), text: "Workbook", user })
    await user.click(dialog.getByRole("button", { name: labels.materials.save }))

    await expect(dialog.findByText(validations.fileRequired)).resolves.toBeVisible()

    await user.upload(fileInput(screen.getByRole("dialog")), new File([new Uint8Array(1500)], "workbook.pdf", { type: "application/pdf" }))

    expect(dialog.getByText("workbook.pdf · 1.5 kB")).toBeVisible()

    await user.click(dialog.getByRole("button", { name: labels.materials.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.materials.saved)
    })
    const form = uploadedForm()

    expect(form).toBeInstanceOf(FormData)
    expect(form.get(LESSON_ATTACHMENT.UPLOAD_FIELDS.LESSON_ID)).toBe(EDITED_LESSON.id)
    expect(form.get(`${LESSON_ATTACHMENT.UPLOAD_FIELDS.TITLE}.en-US`)).toBe("Workbook")
    expect(form.get(LESSON_ATTACHMENT.UPLOAD_FIELDS.FILE)).toBeInstanceOf(File)
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("opens on an empty form for the next file once one is saved", async () => {
    const { user } = await renderMaterials()

    await user.click(screen.getByRole("button", { name: labels.materials.uploadFile }))
    const dialog = within(await screen.findByRole("dialog"))
    await fill({ field: dialog.getByLabelText(labels.materials.titleLabel), text: "Workbook", user })
    await user.upload(fileInput(screen.getByRole("dialog")), new File(["%PDF"], "workbook.pdf", { type: "application/pdf" }))
    await user.click(dialog.getByRole("button", { name: labels.materials.save }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    await user.click(screen.getByRole("button", { name: labels.materials.uploadFile }))
    const next = within(await screen.findByRole("dialog"))

    expect(next.getByLabelText(labels.materials.titleLabel)).toHaveValue("")
    expect(next.queryByText(/^workbook\.pdf/u)).toBeNull()
  })

  it("explains an upload that failed and keeps the dialog open", async () => {
    vi.spyOn(uploadLessonAttachmentMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.TOO_MANY_REQUESTS.code))
    const { user } = await renderMaterials()

    await user.click(screen.getByRole("button", { name: labels.materials.uploadFile }))
    const dialog = within(await screen.findByRole("dialog"))
    await fill({ field: dialog.getByLabelText(labels.materials.titleLabel), text: "Workbook", user })

    await user.upload(fileInput(screen.getByRole("dialog")), new File(["%PDF"], "workbook.pdf", { type: "application/pdf" }))
    await fillPolishInPanel({ entries: [[labels.materials.titleLabel, "Zeszyt"]], user })
    await user.click(dialog.getByRole("button", { name: labels.materials.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.TOO_MANY_REQUESTS)
    })

    expect(uploadedForm().get(`${LESSON_ATTACHMENT.UPLOAD_FIELDS.TITLE}.pl-PL`)).toBe("Zeszyt")
    expect(screen.getByRole("dialog")).toBeVisible()
  })

  it("refuses a file over the size limit before uploading it", async () => {
    const { user } = await renderMaterials()

    await user.click(screen.getByRole("button", { name: labels.materials.uploadFile }))
    const dialog = within(await screen.findByRole("dialog"))
    await fill({ field: dialog.getByLabelText(labels.materials.titleLabel), text: "Huge", user })

    await user.upload(
      fileInput(screen.getByRole("dialog")),
      new File([new Uint8Array(LESSON_ATTACHMENT.MAX_MEGABYTES * FILE_SIZE.BYTES_PER_MEGABYTE + 1)], "huge.zip", {
        type: "application/zip",
      }),
    )
    await user.click(dialog.getByRole("button", { name: labels.materials.save }))

    await expect(
      dialog.findByText(matchableText({ message: validations.fileTooLarge, values: { fileMaxMegabytes: 25 } })),
    ).resolves.toBeVisible()
    expect(uploadLessonAttachmentMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("adds a link after checking its address", async () => {
    const { user } = await renderMaterials()

    await user.click(screen.getByRole("button", { name: labels.materials.addLink }))
    const dialog = within(await screen.findByRole("dialog"))
    await fill({ field: dialog.getByLabelText(labels.materials.titleLabel), text: "Source", user })
    await fill({ field: dialog.getByLabelText(labels.materials.url), text: "http://example.com", user })
    await user.click(dialog.getByRole("button", { name: labels.materials.save }))

    await expect(dialog.findByText(validations.urlInvalid)).resolves.toBeVisible()

    await user.clear(dialog.getByLabelText(labels.materials.url))
    await fill({ field: dialog.getByLabelText(labels.materials.url), text: "https://github.com/saasyland/cli", user })
    await fillPolishInPanel({ entries: [[labels.materials.titleLabel, "Kod"]], user })
    await user.click(dialog.getByRole("button", { name: labels.materials.save }))

    await waitFor(() => {
      expect(createLessonAttachmentMutation.mutationFn).toHaveBeenCalledWith(
        {
          lessonId: EDITED_LESSON.id,
          title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Source", [I18N.SUPPORTED_LOCALE.PL_PL]: "Kod" },
          url: "https://github.com/saasyland/cli",
        },
        expect.anything(),
      )
    })

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    await user.click(screen.getByRole("button", { name: labels.materials.addLink }))
    const next = within(await screen.findByRole("dialog"))

    expect(next.getByLabelText(labels.materials.titleLabel)).toHaveValue("")
    expect(next.getByLabelText(labels.materials.url)).toHaveValue("")
  })

  it("explains a link that could not be added", async () => {
    vi.spyOn(createLessonAttachmentMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    const { user } = await renderMaterials()

    await user.click(screen.getByRole("button", { name: labels.materials.addLink }))
    const dialog = within(await screen.findByRole("dialog"))
    await fill({ field: dialog.getByLabelText(labels.materials.titleLabel), text: "Docs", user })
    await fill({ field: dialog.getByLabelText(labels.materials.url), text: ROUTES.DOCS.INDEX, user })
    await user.click(dialog.getByRole("button", { name: labels.materials.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})

describe("lesson material changes", () => {
  it("renames a file", async () => {
    const { invalidateQueries, user } = await renderMaterials()

    await openMaterialMenu({ item: labels.materials.edit, title: "Slides", user })
    const dialog = within(await screen.findByRole("dialog"))
    await user.clear(dialog.getByLabelText(labels.materials.titleLabel))
    await fill({ field: dialog.getByLabelText(labels.materials.titleLabel), text: "Deck", user })
    await fillPolishInPanel({ entries: [[labels.materials.titleLabel, "Slajdy"]], user })
    await user.click(dialog.getByRole("button", { name: labels.materials.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.materials.saved)
    })

    expect(updateLessonAttachmentMutation.mutationFn).toHaveBeenCalledWith(
      { attachmentId: FILE.id, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Deck", [I18N.SUPPORTED_LOCALE.PL_PL]: "Slajdy" } },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("edits a link, renames a file and explains a failure", async () => {
    const { user } = await renderMaterials()

    await openMaterialMenu({ item: labels.materials.edit, title: "Course docs", user })
    const linkDialog = within(await screen.findByRole("dialog"))

    expect(linkDialog.getByLabelText(labels.materials.url)).toHaveValue(LINK.url)

    await user.clear(linkDialog.getByLabelText(labels.materials.url))
    await fill({ field: linkDialog.getByLabelText(labels.materials.url), text: ROUTES.DOCS.INDEX, user })
    await user.click(linkDialog.getByRole("button", { name: labels.materials.save }))
    await waitFor(() => {
      expect(updateLessonAttachmentMutation.mutationFn).toHaveBeenCalledWith(
        { attachmentId: LINK.id, title: LINK.title, url: ROUTES.DOCS.INDEX },
        expect.anything(),
      )
    })

    vi.spyOn(updateLessonAttachmentMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    await openMaterialMenu({ item: labels.materials.edit, title: "Slides", user })
    const fileDialog = within(await screen.findByRole("dialog"))

    expect(fileDialog.queryByLabelText(labels.materials.url)).toBeNull()

    await user.clear(fileDialog.getByLabelText(labels.materials.titleLabel))
    await fill({ field: fileDialog.getByLabelText(labels.materials.titleLabel), text: "Deck", user })
    await user.click(fileDialog.getByRole("button", { name: labels.materials.save }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })

    expect(updateLessonAttachmentMutation.mutationFn).toHaveBeenLastCalledWith(
      { attachmentId: FILE.id, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Deck" } },
      expect.anything(),
    )
  })
})

describe("deleting lesson materials", () => {
  it("deletes a material from its menu after confirmation and refreshes the lesson", async () => {
    const { invalidateQueries, user } = await renderMaterials()

    await openMaterialMenu({ item: labels.materials.delete, title: "Course docs", user })
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.materials.delete }))

    await waitFor(() => {
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })
    })

    expect(deleteLessonAttachmentMutation.mutationFn).toHaveBeenCalledWith({ attachmentId: LINK.id }, expect.anything())
  })

  it("deletes a material from its menu after confirmation and explains a failure", async () => {
    vi.spyOn(deleteLessonAttachmentMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    const { user } = await renderMaterials()

    await openMaterialMenu({ item: labels.materials.delete, title: "Slides", user })
    const confirm = within(await screen.findByRole("alertdialog"))

    expect(confirm.getByText(formattedText({ message: labels.materials.deleteBody, values: { title: "Slides" } }))).toBeVisible()

    await user.click(confirm.getByRole("button", { name: labels.materials.delete }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })

    expect(deleteLessonAttachmentMutation.mutationFn).toHaveBeenCalledWith({ attachmentId: FILE.id }, expect.anything())
  })
})
