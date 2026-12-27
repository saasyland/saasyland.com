import { cleanup, screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { CHAPTER_MUTATION_KEYS } from "~/src/modules/chapter/chapter.constants"
import type { createChapterMutation } from "~/src/modules/chapter/use-cases/create-chapter"
import type { deleteChapterMutation } from "~/src/modules/chapter/use-cases/delete-chapter"
import type { updateChapterMutation } from "~/src/modules/chapter/use-cases/update-chapter"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_MUTATION_KEYS, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import type { createLessonMutation } from "~/src/modules/lesson/use-cases/create-lesson"
import type { deleteLessonMutation } from "~/src/modules/lesson/use-cases/delete-lesson"

import {
  COURSE,
  COURSE_ID,
  chapterSection,
  clearAdminCourseRouters,
  fillPolishInPanel,
  lessonRow,
  renderAdminCourses,
} from "~/src/routes/__test__/fixtures/admin-course-router"

import { fill } from "~/src/lib/testing/lib/fill"

import validations from "~/messages/en-US/course.validations.json"
import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"

const mutations = vi.hoisted(() => ({
  createChapter: vi.fn<NonNullable<typeof createChapterMutation.mutationFn>>(),
  createLesson: vi.fn<NonNullable<typeof createLessonMutation.mutationFn>>(),
  deleteChapter: vi.fn<NonNullable<typeof deleteChapterMutation.mutationFn>>(),
  deleteLesson: vi.fn<NonNullable<typeof deleteLessonMutation.mutationFn>>(),
  updateChapter: vi.fn<NonNullable<typeof updateChapterMutation.mutationFn>>(),
}))

vi.mock(import("~/src/modules/chapter/use-cases/create-chapter"), () => ({
  createChapterMutation: { mutationFn: mutations.createChapter, mutationKey: CHAPTER_MUTATION_KEYS.CREATE },
}))
vi.mock(import("~/src/modules/chapter/use-cases/update-chapter"), () => ({
  updateChapterMutation: { mutationFn: mutations.updateChapter, mutationKey: CHAPTER_MUTATION_KEYS.UPDATE },
}))
vi.mock(import("~/src/modules/chapter/use-cases/delete-chapter"), () => ({
  deleteChapterMutation: { mutationFn: mutations.deleteChapter, mutationKey: CHAPTER_MUTATION_KEYS.DELETE },
}))
vi.mock(import("~/src/modules/lesson/use-cases/create-lesson"), () => ({
  createLessonMutation: { mutationFn: mutations.createLesson, mutationKey: LESSON_MUTATION_KEYS.CREATE },
}))
vi.mock(import("~/src/modules/lesson/use-cases/delete-lesson"), () => ({
  deleteLessonMutation: { mutationFn: mutations.deleteLesson, mutationKey: LESSON_MUTATION_KEYS.DELETE },
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  mutations.createChapter.mockResolvedValue({ id: "chapter-three" })
  mutations.updateChapter.mockResolvedValue({ id: "chapter-one" })
  mutations.deleteChapter.mockResolvedValue({ id: "chapter-one" })
  mutations.createLesson.mockResolvedValue({ id: "lesson-new" })
  mutations.deleteLesson.mockResolvedValue({ id: "lesson-sessions" })
})

afterEach(() => {
  cleanup()
  clearAdminCourseRouters()
  vi.restoreAllMocks()
})

describe("admin course chapters", () => {
  it("invites the first chapter of an empty course", async () => {
    await renderAdminCourses({ editor: { chapters: [], course: COURSE }, path: `/admin/courses/${COURSE_ID}` })

    expect(screen.getByText(labels.curriculum.empty)).toBeVisible()
  })

  it("adds and renames chapters", async () => {
    const { user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

    await user.click(screen.getByRole("button", { name: labels.curriculum.addChapter }))
    const dialog = await screen.findByRole("dialog")
    await fill({ field: within(dialog).getByLabelText(labels.chapter.title), text: "Launch", user })
    await fillPolishInPanel({ entries: [[labels.chapter.summary, "Pierwsze kroki."]], user })
    await user.click(within(dialog).getByRole("button", { name: labels.chapter.save }))

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    expect(mutations.createChapter).toHaveBeenCalledWith(
      { courseId: COURSE_ID, summary: { "pl-PL": "Pierwsze kroki." }, title: { "en-US": "Launch" } },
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
      expect(mutations.updateChapter).toHaveBeenCalledWith(
        { chapterId: "chapter-two", summary: { "en-US": "Getting paid." }, title: { "en-US": "Shipping" } },
        expect.anything(),
      )
    })
  })

  it("opens on an empty form for the next chapter once one is saved, and keeps a closed draft", async () => {
    const { user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })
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
    const { user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

    await user.click(screen.getByRole("button", { name: "Actions for Foundations" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    const confirm = await screen.findByRole("alertdialog")

    expect(within(confirm).getByText(labels.curriculum.deleteChapterTitle)).toBeVisible()

    await user.click(within(confirm).getByRole("button", { name: labels.curriculum.delete }))
    await waitFor(() => {
      expect(mutations.deleteChapter).toHaveBeenCalledWith({ chapterId: "chapter-one" }, expect.anything())
    })
  })

  it("explains a failed chapter save and keeps the dialog open", async () => {
    mutations.updateChapter.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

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
    mutations.createLesson.mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
    const { user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

    await user.click(within(chapterSection("Product")).getByRole("button", { name: "Add lesson to Product" }))
    const dialog = await screen.findByRole("dialog")
    await fill({ field: within(dialog).getByLabelText(labels.lesson.title), text: "Checkout", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.summary), text: "Paying.", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.slug), text: "checkout", user })
    await user.click(within(dialog).getByRole("button", { name: labels.lesson.save }))

    await expect(within(dialog).findByText(validations.lessonSlugTaken)).resolves.toBeVisible()
    expect(within(dialog).getByLabelText(labels.lesson.slug)).toHaveAttribute("aria-invalid", "true")
    expect(toast.error).not.toHaveBeenCalled()
    expect(mutations.createLesson).toHaveBeenCalledWith(
      {
        access: LESSON_ACCESS.PAID,
        chapterId: "chapter-two",
        format: LESSON_FORMAT.VIDEO,
        slug: "checkout",
        status: LESSON_STATUS.DRAFT,
        summary: { "en-US": "Paying." },
        title: { "en-US": "Checkout" },
      },
      expect.anything(),
    )
    expect(screen.getByRole("dialog")).toBeVisible()
  })

  it("opens each lesson in its editor and shows the state of its video", async () => {
    const { user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

    await user.click(within(lessonRow("Sessions")).getByRole("button", { name: "Actions for Sessions" }))

    await expect(screen.findByRole("menuitem", { name: labels.curriculum.edit })).resolves.toHaveAttribute(
      "href",
      `/admin/courses/${COURSE_ID}/lessons/lesson-sessions`,
    )

    await user.keyboard("{Escape}")

    expect(within(lessonRow("Boundaries")).getByText("Boundaries take · 2:05")).toBeVisible()
    expect(within(lessonRow("Boundaries")).queryByText(labels.curriculum.video.none)).toBeNull()
    expect(within(lessonRow("Sessions")).getByText(labels.curriculum.video.none)).toBeVisible()
    expect(within(lessonRow("Billing")).getByText(labels.curriculum.video.status.failed)).toBeVisible()
    expect(within(lessonRow("Glossary")).getByText(labels.curriculum.video.text)).toBeVisible()
    expect(screen.getByText("Where everything starts.")).toBeVisible()
  })

  it("deletes lessons", async () => {
    const { user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

    await user.click(screen.getByRole("button", { name: "Actions for Sessions" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))
    await waitFor(() => {
      expect(mutations.deleteLesson).toHaveBeenCalledWith({ lessonId: "lesson-sessions" }, expect.anything())
    })
  })

  it("explains a failed curriculum change", async () => {
    mutations.deleteLesson.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

    await user.click(screen.getByRole("button", { name: "Actions for Sessions" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })

  it("explains a failed chapter delete", async () => {
    mutations.deleteChapter.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

    await user.click(screen.getByRole("button", { name: "Actions for Foundations" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})
