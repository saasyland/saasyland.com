import { act, screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { deleteLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/delete-lesson-attachment"
import { reorderLessonAttachmentsMutation } from "~/src/modules/lesson-attachment/use-cases/reorder-lesson-attachments"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { renderPage } from "~/src/lib/testing/render/page"

import { PUBLISHED_COURSE } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/courses"

import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import { ROUTES } from "~/src/routes"

const readEditor = vi.hoisted(() => vi.fn<() => Promise<Course["editor"]>>())

vi.mock(import("~/src/modules/course/use-cases/get-course-editor"), async (importOriginal) => {
  const original = await importOriginal()

  return {
    courseEditorQuery: (input: Course["courseIdInput"]) => ({
      ...original.courseEditorQuery(input),
      queryFn: readEditor,
    }),
  }
})

const LESSON_ID = "boundaries"

const link = ({ id, position, title }: { readonly id: string; readonly position: number; readonly title: string }) => ({
  id,
  kind: LESSON_ATTACHMENT.KIND.LINK,
  lessonId: LESSON_ID,
  position,
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: title },
  url: "/docs",
})

const SLIDES = link({ id: "slides", position: 1, title: "Slides" })
const COURSE_DOCS = link({ id: "course-docs", position: 2, title: "Course docs" })
const WORKBOOK = link({ id: "workbook", position: 3, title: "Workbook" })

const editorWith = (attachments: Course["editorAttachment"][]): Course["editor"] => ({
  chapters: [
    {
      id: "foundations",
      lessons: [
        {
          access: LESSON.ACCESS.PAID,
          attachments,
          chapterId: "foundations",
          description: {},
          format: LESSON.FORMAT.VIDEO,
          id: LESSON_ID,
          keyMoments: [],
          position: 1,
          slug: LESSON_ID,
          status: LESSON.STATUS.PUBLISHED,
          summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Start here." },
          title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Boundaries" },
          video: null,
        },
      ],
      position: 1,
      summary: {},
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Foundations" },
    },
  ],
  course: PUBLISHED_COURSE,
})

const renderMaterials = (attachments: Course["editorAttachment"][] = [SLIDES, COURSE_DOCS]) =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: `${ROUTES.ADMIN.COURSES.INDEX}/${PUBLISHED_COURSE.id}/lessons/${LESSON_ID}`,

    seed: (queryClient) => {
      queryClient.setQueryData(courseEditorQuery({ courseId: PUBLISHED_COURSE.id }).queryKey, editorWith(attachments))
    },
  })

const materialTitles = (): string[] =>
  within(screen.getByRole("grid", { name: labels.materials.title }))
    .getAllByRole("row")
    .map((row) => row.querySelector("p")?.textContent ?? "")

const dragMaterial = async ({
  name,
  steps,
  user,
}: {
  readonly name: string
  readonly steps: readonly (readonly [string, string])[]
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  const row = screen.getByRole("row", { name })
  act(() => {
    row.focus()
  })
  await user.keyboard("{ArrowRight}")
  await user.keyboard("{Enter}")
  await Array.fromAsync(steps, async ([key, target]) => {
    await user.keyboard(key)
    await waitFor(() => {
      expect(document.activeElement).toHaveAttribute("aria-label", target)
    })
  })

  await user.keyboard("{Enter}")
}

const moveSlidesDown = (user: ReturnType<typeof userEvent.setup>): Promise<void> =>
  dragMaterial({ name: "Slides", steps: [["{ArrowDown}", "Insert after Course docs"]], user })

beforeEach(() => {
  vi.spyOn(reorderLessonAttachmentsMutation, "mutationFn").mockResolvedValue({ lessonId: LESSON_ID })
  vi.spyOn(deleteLessonAttachmentMutation, "mutationFn").mockResolvedValue({ id: SLIDES.id })
  readEditor.mockResolvedValue(editorWith([COURSE_DOCS, SLIDES]))
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("the order of a lesson's materials", () => {
  it("moves a material by its handle with the keyboard, shows its new place while it saves, and keeps it once the lesson reloads", async () => {
    const saved = Promise.withResolvers<{ lessonId: Lesson["select"]["id"] }>()
    vi.spyOn(reorderLessonAttachmentsMutation, "mutationFn").mockReturnValue(saved.promise)
    const { queryClient, user } = await renderMaterials()

    expect(screen.getByText(labels.materials.reorderHint)).toBeVisible()

    await dragMaterial({
      name: "Course docs",
      steps: [
        ["{ArrowUp}", "Insert between Slides and Course docs"],
        ["{ArrowUp}", "Insert before Slides"],
      ],
      user,
    })

    await waitFor(() => {
      expect(reorderLessonAttachmentsMutation.mutationFn).toHaveBeenCalledWith(
        { attachmentIds: [COURSE_DOCS.id, SLIDES.id], lessonId: LESSON_ID },
        expect.anything(),
      )
    })

    expect(materialTitles()).toStrictEqual(["Course docs", "Slides"])

    saved.resolve({ lessonId: LESSON_ID })
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(readEditor).toHaveBeenCalledOnce()
    expect(materialTitles()).toStrictEqual(["Course docs", "Slides"])
  })

  it("keeps the order of a saved move when the lesson cannot be loaded again", async () => {
    readEditor.mockRejectedValue(new Error(ERROR_CODES.INTERNAL_ERROR.code))
    const { queryClient, user } = await renderMaterials()

    await moveSlidesDown(user)
    await waitFor(() => {
      expect(readEditor).toHaveBeenCalledOnce()
    })
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })
    await act(() => queryClient.cancelQueries())

    expect(materialTitles()).toStrictEqual(["Course docs", "Slides"])
  })

  it("keeps a move made while another material is being deleted, and saves the whole order after the delete", async () => {
    const deleted = Promise.withResolvers<{ id: string }>()
    vi.spyOn(deleteLessonAttachmentMutation, "mutationFn").mockReturnValue(deleted.promise)
    readEditor.mockResolvedValue(editorWith([WORKBOOK, COURSE_DOCS]))
    const { user } = await renderMaterials([SLIDES, COURSE_DOCS, WORKBOOK])

    await user.click(screen.getByRole("button", { name: "Actions for Slides" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.materials.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.materials.delete }))
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull()
    })
    await dragMaterial({
      name: "Workbook",
      steps: [
        ["{ArrowUp}", "Insert between Course docs and Workbook"],
        ["{ArrowUp}", "Insert between Slides and Course docs"],
      ],
      user,
    })

    await waitFor(() => {
      expect(materialTitles()).toStrictEqual(["Slides", "Workbook", "Course docs"])
    })

    expect(reorderLessonAttachmentsMutation.mutationFn).not.toHaveBeenCalled()

    deleted.resolve({ id: SLIDES.id })
    await waitFor(() => {
      expect(reorderLessonAttachmentsMutation.mutationFn).toHaveBeenCalledWith(
        { attachmentIds: [SLIDES.id, WORKBOOK.id, COURSE_DOCS.id], lessonId: LESSON_ID },
        expect.anything(),
      )
    })
    await waitFor(() => {
      expect(materialTitles()).toStrictEqual(["Workbook", "Course docs"])
    })
  })

  it("puts a material back as soon as its move fails, before the lesson has loaded again", async () => {
    vi.spyOn(reorderLessonAttachmentsMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    readEditor.mockReturnValue(Promise.withResolvers<Course["editor"]>().promise)
    const { user } = await renderMaterials()

    await moveSlidesDown(user)
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })

    expect(reorderLessonAttachmentsMutation.mutationFn).toHaveBeenCalledWith(
      { attachmentIds: [COURSE_DOCS.id, SLIDES.id], lessonId: LESSON_ID },
      expect.anything(),
    )

    await waitFor(() => {
      expect(materialTitles()).toStrictEqual(["Slides", "Course docs"])
    })
  })

  it("shows the order the lesson reloads with once a move is saved", async () => {
    readEditor.mockResolvedValue(editorWith([SLIDES, COURSE_DOCS]))
    const { user } = await renderMaterials()

    await moveSlidesDown(user)
    await waitFor(() => {
      expect(readEditor).toHaveBeenCalledOnce()
    })

    await waitFor(() => {
      expect(materialTitles()).toStrictEqual(["Slides", "Course docs"])
    })
  })
})
