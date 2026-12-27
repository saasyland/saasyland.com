import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { LESSON_ATTACHMENT_KIND, LESSON_ATTACHMENT_MUTATION_KEYS } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import type { deleteLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/delete-lesson-attachment"
import type { reorderLessonAttachmentsMutation } from "~/src/modules/lesson-attachment/use-cases/reorder-lesson-attachments"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"

import { adminQueryClient, renderAdminRoute } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { COURSE } from "~/src/presentation/components/custom/admin/courses/__test__/courses.fixtures"
import { LessonMaterials } from "~/src/presentation/components/custom/admin/courses/lesson-materials"

import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"

const reorder = vi.hoisted(() => vi.fn<NonNullable<typeof reorderLessonAttachmentsMutation.mutationFn>>())
const deleteAttachment = vi.hoisted(() => vi.fn<NonNullable<typeof deleteLessonAttachmentMutation.mutationFn>>())
const readEditor = vi.hoisted(() => vi.fn<() => Promise<Course["editor"]>>())

vi.mock(import("~/src/modules/lesson-attachment/use-cases/reorder-lesson-attachments"), () => ({
  reorderLessonAttachmentsMutation: { mutationFn: reorder, mutationKey: LESSON_ATTACHMENT_MUTATION_KEYS.REORDER },
}))
vi.mock(import("~/src/modules/lesson-attachment/use-cases/delete-lesson-attachment"), () => ({
  deleteLessonAttachmentMutation: { mutationFn: deleteAttachment, mutationKey: LESSON_ATTACHMENT_MUTATION_KEYS.DELETE },
}))
vi.mock(import("~/src/modules/course/use-cases/get-course-editor"), async (importOriginal) => {
  const original = await importOriginal()

  return {
    courseEditorQuery: (input: Course["getCourseEditor"]) => ({
      ...original.courseEditorQuery(input),
      queryFn: readEditor,
    }),
  }
})

const LESSON_ID = "boundaries"

const link = ({ id, position, title }: { readonly id: string; readonly position: number; readonly title: string }) => ({
  id,
  kind: LESSON_ATTACHMENT_KIND.LINK,
  lessonId: LESSON_ID,
  position,
  title: { "en-US": title },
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
          access: LESSON_ACCESS.PAID,
          attachments,
          chapterId: "foundations",
          description: {},
          format: LESSON_FORMAT.VIDEO,
          id: LESSON_ID,
          keyMoments: [],
          position: 1,
          slug: LESSON_ID,
          status: LESSON_STATUS.PUBLISHED,
          summary: { "en-US": "Start here." },
          title: { "en-US": "Boundaries" },
          video: null,
        },
      ],
      position: 1,
      summary: {},
      title: { "en-US": "Foundations" },
    },
  ],
  course: COURSE,
})

const renderMaterials = async (attachments: Course["editorAttachment"][] = [SLIDES, COURSE_DOCS]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(courseEditorQuery({ courseId: COURSE.id }).queryKey, editorWith(attachments))
  await renderAdminRoute({
    Page: LessonMaterials,
    id: "/admin/courses/$courseId_/lessons/$lessonId",
    path: "/admin/courses/$courseId/lessons/$lessonId",
    queryClient,
    url: `/admin/courses/${COURSE.id}/lessons/${LESSON_ID}`,
  })

  return { queryClient, user: userEvent.setup({ delay: null }) }
}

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
  for (const [key, target] of steps) {
    await user.keyboard(key)
    await waitFor(() => {
      expect(document.activeElement).toHaveAttribute("aria-label", target)
    })
  }

  await user.keyboard("{Enter}")
}

const moveSlidesDown = (user: ReturnType<typeof userEvent.setup>): Promise<void> =>
  dragMaterial({ name: "Slides", steps: [["{ArrowDown}", "Insert after Course docs"]], user })

beforeEach(() => {
  reorder.mockReset().mockResolvedValue({ lessonId: LESSON_ID })
  deleteAttachment.mockReset().mockResolvedValue({ id: SLIDES.id })
  readEditor.mockReset().mockResolvedValue(editorWith([COURSE_DOCS, SLIDES]))
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("the order of a lesson's materials", () => {
  it("moves a material by its handle with the keyboard, shows its new place while it saves, and keeps it once the lesson reloads", async () => {
    const saved = Promise.withResolvers<{ lessonId: string }>()
    reorder.mockReturnValueOnce(saved.promise)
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
      expect(reorder).toHaveBeenCalledWith({ attachmentIds: [COURSE_DOCS.id, SLIDES.id], lessonId: LESSON_ID }, expect.anything())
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
    readEditor.mockRejectedValue(new Error(ERROR_CODES.INTERNAL_ERROR))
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
    deleteAttachment.mockReturnValueOnce(deleted.promise)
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

    expect(reorder).not.toHaveBeenCalled()

    deleted.resolve({ id: SLIDES.id })
    await waitFor(() => {
      expect(reorder).toHaveBeenCalledWith(
        { attachmentIds: [SLIDES.id, WORKBOOK.id, COURSE_DOCS.id], lessonId: LESSON_ID },
        expect.anything(),
      )
    })
    await waitFor(() => {
      expect(materialTitles()).toStrictEqual(["Workbook", "Course docs"])
    })
  })

  it("puts a material back as soon as its move fails, before the lesson has loaded again", async () => {
    reorder.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    readEditor.mockReturnValue(Promise.withResolvers<Course["editor"]>().promise)
    const { user } = await renderMaterials()

    await moveSlidesDown(user)
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })

    expect(reorder).toHaveBeenCalledWith({ attachmentIds: [COURSE_DOCS.id, SLIDES.id], lessonId: LESSON_ID }, expect.anything())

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
