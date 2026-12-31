import { screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { createChapterMutation } from "~/src/modules/chapter/use-cases/create-chapter"
import { deleteChapterMutation } from "~/src/modules/chapter/use-cases/delete-chapter"
import { updateChapterMutation } from "~/src/modules/chapter/use-cases/update-chapter"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { createLessonMutation } from "~/src/modules/lesson/use-cases/create-lesson"
import { deleteLessonMutation } from "~/src/modules/lesson/use-cases/delete-lesson"

import { fill } from "~/src/lib/testing/lib/fill"

import { COURSE_PATH, EDITED_COURSE } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-editor"
import { fillPolishInPanel, renderAdminCourses } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-pages"

import validations from "~/messages/en-US/course.validations.json"
import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(createChapterMutation, "mutationFn").mockResolvedValue({ id: "chapter-three" })
  vi.spyOn(updateChapterMutation, "mutationFn").mockResolvedValue({ id: "chapter-one" })
  vi.spyOn(deleteChapterMutation, "mutationFn").mockResolvedValue({ id: "chapter-one" })
  vi.spyOn(createLessonMutation, "mutationFn").mockResolvedValue({ id: "lesson-new" })
  vi.spyOn(deleteLessonMutation, "mutationFn").mockResolvedValue({ id: "lesson-sessions" })
})

describe("admin course chapters", () => {
  it("invites the first chapter of an empty course", async () => {
    await renderAdminCourses({ editor: { chapters: [], course: EDITED_COURSE }, path: COURSE_PATH })

    expect(screen.getByText(labels.curriculum.empty)).toBeVisible()
  })

  it("adds and renames chapters", async () => {
    const { user } = await renderAdminCourses({ path: COURSE_PATH })

    await user.click(screen.getByRole("button", { name: labels.curriculum.addChapter }))
    const dialog = await screen.findByRole("dialog")
    await fill({ field: within(dialog).getByLabelText(labels.chapter.title), text: "Launch", user })
    await fillPolishInPanel({ entries: [[labels.chapter.summary, "Pierwsze kroki."]], user })
    await user.click(within(dialog).getByRole("button", { name: labels.chapter.save }))

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    expect(createChapterMutation.mutationFn).toHaveBeenCalledWith(
      {
        courseId: EDITED_COURSE.id,
        summary: { [I18N.SUPPORTED_LOCALE.PL_PL]: "Pierwsze kroki." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Launch" },
      },
      expect.anything(),
    )
    expect(toast.success).toHaveBeenCalledWith(labels.chapter.saved)

    await user.click(screen.getByRole("button", { name: "Actions for Product" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.edit }))
    const rename = await screen.findByRole("dialog")

    expect(within(rename).getByRole("heading", { name: labels.chapter.edit })).toBeVisible()

    await user.clear(within(rename).getByLabelText(labels.chapter.title))
    await fill({ field: within(rename).getByLabelText(labels.chapter.title), text: "Shipping", user })
    await fill({ field: within(rename).getByLabelText(labels.chapter.summary), text: "Getting paid.", user })
    await user.click(within(rename).getByRole("button", { name: labels.chapter.save }))

    await waitFor(() => {
      expect(updateChapterMutation.mutationFn).toHaveBeenCalledWith(
        {
          chapterId: "chapter-two",
          summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Getting paid." },
          title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Shipping" },
        },
        expect.anything(),
      )
    })
  })

  it("opens on an empty form for the next chapter once one is saved, and keeps a closed draft", async () => {
    const { user } = await renderAdminCourses({ path: COURSE_PATH })
    const openDialog = async (): Promise<HTMLElement> => {
      await user.click(screen.getByRole("button", { name: labels.curriculum.addChapter }))

      return screen.findByRole("dialog")
    }

    const dialog = await openDialog()
    await fill({ field: within(dialog).getByLabelText(labels.chapter.title), text: "Launch", user })
    await user.click(within(dialog).getByRole("button", { name: labels.chapter.save }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    const next = await openDialog()

    expect(within(next).getByLabelText(labels.chapter.title)).toHaveValue("")

    await fill({ field: within(next).getByLabelText(labels.chapter.title), text: "Growth", user })
    await user.keyboard("{Escape}")
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    const draft = await openDialog()

    expect(within(draft).getByLabelText(labels.chapter.title)).toHaveValue("Growth")
  })

  it("deletes chapters", async () => {
    const { user } = await renderAdminCourses({ path: COURSE_PATH })

    await user.click(screen.getByRole("button", { name: "Actions for Foundations" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    const confirm = await screen.findByRole("alertdialog")

    expect(within(confirm).getByText(labels.curriculum.deleteChapterTitle)).toBeVisible()

    await user.click(within(confirm).getByRole("button", { name: labels.curriculum.delete }))
    await waitFor(() => {
      expect(deleteChapterMutation.mutationFn).toHaveBeenCalledWith({ chapterId: "chapter-one" }, expect.anything())
    })
  })

  it("explains a new chapter that could not be saved and keeps its draft", async () => {
    vi.spyOn(createChapterMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    const { user } = await renderAdminCourses({ path: COURSE_PATH })

    await user.click(screen.getByRole("button", { name: labels.curriculum.addChapter }))
    const dialog = await screen.findByRole("dialog")
    await fill({ field: within(dialog).getByLabelText(labels.chapter.title), text: "Launch", user })
    await user.click(within(dialog).getByRole("button", { name: labels.chapter.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })

    expect(within(dialog).getByLabelText(labels.chapter.title)).toHaveValue("Launch")
  })

  it("explains a failed chapter save and keeps the dialog open", async () => {
    vi.spyOn(updateChapterMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    const { user } = await renderAdminCourses({ path: COURSE_PATH })

    await user.click(screen.getByRole("button", { name: "Actions for Product" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.edit }))
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: labels.chapter.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })

    expect(screen.getByRole("dialog")).toBeVisible()
  })
})

describe("admin course lessons", () => {
  it("adds a lesson without a video and refuses a slug another lesson of the course uses", async () => {
    vi.spyOn(createLessonMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.CONFLICT.code))
    const { user } = await renderAdminCourses({ path: COURSE_PATH })

    await user.click(within(screen.getByRole("row", { name: "Product" })).getByRole("button", { name: "Add lesson to Product" }))
    const dialog = await screen.findByRole("dialog")
    await fill({ field: within(dialog).getByLabelText(labels.lesson.title), text: "Checkout", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.summary), text: "Paying.", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.slug), text: "checkout", user })
    await user.click(within(dialog).getByRole("button", { name: labels.lesson.save }))

    await expect(within(dialog).findByText(validations.lessonSlugTaken)).resolves.toBeVisible()
    expect(within(dialog).getByLabelText(labels.lesson.slug)).toHaveAttribute("aria-invalid", "true")
    expect(toast.error).not.toHaveBeenCalled()
    expect(createLessonMutation.mutationFn).toHaveBeenCalledWith(
      {
        access: LESSON.ACCESS.PAID,
        chapterId: "chapter-two",
        format: LESSON.FORMAT.VIDEO,
        slug: "checkout",
        status: LESSON.STATUS.DRAFT,
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Paying." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Checkout" },
      },
      expect.anything(),
    )
    expect(screen.getByRole("dialog")).toBeVisible()
  })

  it("shows the state of each lesson and its video, and links to the editor of each", async () => {
    const { user } = await renderAdminCourses({ path: COURSE_PATH })

    const boundaries = within(screen.getByRole("row", { name: "Boundaries" }))

    expect(boundaries.getByText("Boundaries take · 2:05")).toBeVisible()
    expect(boundaries.queryByText(labels.curriculum.video.none)).toBeNull()
    expect(boundaries.getByText(labels.lesson.accessLevels.preview)).toBeVisible()

    const sessions = within(screen.getByRole("row", { name: "Sessions" }))

    expect(sessions.getByText(labels.curriculum.video.none)).toBeVisible()
    expect(sessions.getByText(labels.lesson.statuses.draft)).toBeVisible()
    expect(within(screen.getByRole("row", { name: "Billing" })).getByText(labels.curriculum.video.status.failed)).toBeVisible()
    expect(within(screen.getByRole("row", { name: "Glossary" })).getByText(labels.curriculum.video.text)).toBeVisible()
    expect(within(screen.getByRole("row", { name: "Product" })).getByText(labels.curriculum.noLessons)).toBeVisible()
    expect(screen.getByText("Where everything starts.")).toBeVisible()

    await user.click(sessions.getByRole("button", { name: "Actions for Sessions" }))

    await expect(screen.findByRole("menuitem", { name: labels.curriculum.edit })).resolves.toHaveAttribute(
      "href",
      `${COURSE_PATH}/lessons/lesson-sessions`,
    )
  })

  it("deletes lessons", async () => {
    const { user } = await renderAdminCourses({ path: COURSE_PATH })

    await user.click(screen.getByRole("button", { name: "Actions for Sessions" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))
    await waitFor(() => {
      expect(deleteLessonMutation.mutationFn).toHaveBeenCalledWith({ lessonId: "lesson-sessions" }, expect.anything())
    })
  })

  it("explains a failed curriculum change", async () => {
    vi.spyOn(deleteLessonMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    const { user } = await renderAdminCourses({ path: COURSE_PATH })

    await user.click(screen.getByRole("button", { name: "Actions for Sessions" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })

  it("explains a failed chapter delete", async () => {
    vi.spyOn(deleteChapterMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    const { user } = await renderAdminCourses({ path: COURSE_PATH })

    await user.click(screen.getByRole("button", { name: "Actions for Foundations" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})
