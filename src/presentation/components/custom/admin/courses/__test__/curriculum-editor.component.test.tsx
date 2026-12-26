import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { FIRST_POSITION } from "~/src/modules/_core/constants/ordering"
import { COURSE_MUTATION_KEYS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import type { reorderCurriculumMutation } from "~/src/modules/course/use-cases/reorder-curriculum"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_MUTATION_KEYS, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import type { deleteLessonMutation } from "~/src/modules/lesson/use-cases/delete-lesson"

import { LOCAL_UPLOAD_PHASE, type LocalVideoUpload } from "~/src/hooks/use-video-upload"

import { adminQueryClient, renderAdminRoute } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { COURSE } from "~/src/presentation/components/custom/admin/courses/__test__/courses.fixtures"
import { CurriculumEditor } from "~/src/presentation/components/custom/admin/courses/curriculum-editor"

import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"

const reorder = vi.hoisted(() => vi.fn<NonNullable<typeof reorderCurriculumMutation.mutationFn>>())
const deleteLesson = vi.hoisted(() => vi.fn<NonNullable<typeof deleteLessonMutation.mutationFn>>())
const storedEditor = vi.hoisted(() => vi.fn<() => Course["editor"]>())
const localUpload = vi.hoisted(() => vi.fn<(lessonId: string) => LocalVideoUpload | undefined>())

vi.mock(import("~/src/modules/course/use-cases/reorder-curriculum"), () => ({
  reorderCurriculumMutation: { mutationFn: reorder, mutationKey: COURSE_MUTATION_KEYS.REORDER_CURRICULUM },
}))
vi.mock(import("~/src/modules/lesson/use-cases/delete-lesson"), () => ({
  deleteLessonMutation: { mutationFn: deleteLesson, mutationKey: LESSON_MUTATION_KEYS.DELETE },
}))
vi.mock(import("~/src/modules/course/use-cases/get-course-editor"), async (importOriginal) => {
  const original = await importOriginal()

  return {
    courseEditorQuery: (input: Course["getCourseEditor"]) => ({
      ...original.courseEditorQuery(input),
      queryFn: () => storedEditor(),
    }),
  }
})
vi.mock(import("~/src/hooks/use-video-upload"), async (importOriginal) => ({
  ...(await importOriginal()),

  useVideoUpload: (lessonId: string) => ({
    cancel: vi.fn<(uploadId?: string) => Promise<void>>(),
    start: vi.fn<(file: File) => Promise<void>>(),
    upload: localUpload(lessonId),
  }),
}))

const RECORDING = new File(["take"], "take.mp4", { type: "video/mp4" })

const lesson = ({
  chapterId,
  id,
  position,
}: {
  readonly chapterId: string
  readonly id: string
  readonly position: number
}): Course["editorLesson"] => ({
  access: LESSON_ACCESS.PAID,
  attachments: [],
  chapterId,
  description: {},
  format: LESSON_FORMAT.VIDEO,
  id,
  keyMoments: [],
  position,
  slug: id,
  status: LESSON_STATUS.PUBLISHED,
  summary: { "en-US": id },
  title: { "en-US": id[0]?.toUpperCase() + id.slice(1) },
  video: null,
})

const EDITOR: Course["editor"] = {
  chapters: [
    {
      id: "foundations",
      lessons: [
        lesson({ chapterId: "foundations", id: "boundaries", position: 1 }),
        lesson({ chapterId: "foundations", id: "sessions", position: 2 }),
      ],
      position: 1,
      summary: {},
      title: { "en-US": "Foundations" },
    },
    {
      id: "product",
      lessons: [lesson({ chapterId: "product", id: "billing", position: 1 })],
      position: 2,
      summary: {},
      title: { "en-US": "Product" },
    },
  ],
  course: COURSE,
}

const LESSONS = EDITOR.chapters.flatMap((chapter) => chapter.lessons)

const editorInOrder = ({ chapters }: Course["reorderCurriculum"]): Course["editor"] => ({
  ...EDITOR,
  chapters: chapters.flatMap(({ chapterId, lessonIds }, chapterIndex) =>
    EDITOR.chapters
      .filter(({ id }) => id === chapterId)
      .map((stored) =>
        Object.assign(structuredClone(stored), {
          lessons: lessonIds
            .flatMap((lessonId) => LESSONS.filter(({ id }) => id === lessonId))
            .map((item, lessonIndex) => Object.assign(structuredClone(item), { chapterId, position: lessonIndex + FIRST_POSITION })),
          position: chapterIndex + FIRST_POSITION,
        }),
      ),
  ),
})

const holdsLessonsOf = ({ chapters }: Course["reorderCurriculum"]): boolean => {
  const stored = new Set(storedEditor().chapters.flatMap(({ lessons }) => lessons.map(({ id }) => id)))
  const wanted = chapters.flatMap(({ lessonIds }) => lessonIds)

  return wanted.length === stored.size && wanted.every((id) => stored.has(id))
}

const withoutLesson = ({ editor, lessonId }: { readonly editor: Course["editor"]; readonly lessonId: string }): Course["editor"] => ({
  ...editor,
  chapters: editor.chapters.map((chapter) => ({ ...chapter, lessons: chapter.lessons.filter(({ id }) => id !== lessonId) })),
})

const holdSaves = (): (() => void) => {
  const pending: (() => void)[] = []
  reorder.mockImplementation((input) => {
    const { promise, reject, resolve } = Promise.withResolvers<Awaited<ReturnType<typeof reorder>>>()
    pending.push(() => {
      if (holdsLessonsOf(input)) {
        storedEditor.mockReturnValue(editorInOrder(input))
        resolve({ courseId: input.courseId, moved: 1 })

        return
      }

      reject(new Error(ERROR_CODES.CONFLICT))
    })

    return promise
  })

  return () => {
    act(() => {
      pending.shift()?.()
    })
  }
}

const renderCurriculum = async () => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(courseEditorQuery({ courseId: COURSE.id }).queryKey, EDITOR)
  await renderAdminRoute({
    Page: CurriculumEditor,
    path: "/admin/courses/$courseId",
    queryClient,
    url: `/admin/courses/${COURSE.id}`,
  })

  return { queryClient, user: userEvent.setup({ delay: null }) }
}

const rowTitles = (): string[] =>
  within(screen.getByRole("grid", { name: labels.curriculum.title }))
    .getAllByRole("row")
    .map((row) => row.querySelector("h3, p")?.textContent ?? "")
    .filter((title) => title !== "")

const dragWithKeyboard = async ({
  name,
  start,
  steps,
  user,
}: {
  readonly name: string
  readonly start: string
  readonly steps: readonly (readonly [string, string])[]
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  const row = screen.getByRole("row", { name })
  act(() => {
    row.focus()
  })
  await user.keyboard("{ArrowRight}")
  await user.keyboard("{Enter}")
  await waitFor(() => {
    expect(document.activeElement).toHaveAttribute("aria-label", start)
  })
  for (const [key, target] of steps) {
    await user.keyboard(key)
    await waitFor(() => {
      expect(document.activeElement).toHaveAttribute("aria-label", target)
    })
  }

  await user.keyboard("{Enter}")
}

beforeEach(() => {
  storedEditor.mockReturnValue(EDITOR)
  reorder.mockImplementation((input) => {
    storedEditor.mockReturnValue(editorInOrder(input))

    return Promise.resolve({ courseId: input.courseId, moved: 2 })
  })
  deleteLesson.mockImplementation(({ lessonId }) => {
    storedEditor.mockReturnValue(withoutLesson({ editor: storedEditor(), lessonId }))

    return Promise.resolve({ id: lessonId })
  })
  localUpload.mockReset()
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("curriculum order", () => {
  it("lists every chapter with its lessons below it and explains how to move them", async () => {
    await renderCurriculum()

    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Sessions", "Product", "Billing"])
    expect(screen.getByText(labels.curriculum.reorderHint)).toBeVisible()
  })

  it("moves a lesson into another chapter with the keyboard and saves the whole order", async () => {
    const { user } = await renderCurriculum()

    await dragWithKeyboard({
      name: "Sessions",
      start: "Insert between Sessions and Product",
      steps: [["{ArrowDown}", "Insert between Product and Billing"]],
      user,
    })

    await waitFor(() => {
      expect(reorder).toHaveBeenCalledWith(
        {
          chapters: [
            { chapterId: "foundations", lessonIds: ["boundaries"] },
            { chapterId: "product", lessonIds: ["sessions", "billing"] },
          ],
          courseId: COURSE.id,
        },
        expect.anything(),
      )
    })

    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions", "Billing"])
  })

  it("moves a chapter with its lessons and puts the order back when the server refuses it", async () => {
    reorder.mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
    const { user } = await renderCurriculum()

    await dragWithKeyboard({
      name: "Product",
      start: "Insert after Billing",
      steps: [
        ["{ArrowUp}", "Insert between Sessions and Product"],
        ["{ArrowUp}", "Insert before Foundations"],
      ],
      user,
    })

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.CONFLICT)
    })

    expect(reorder).toHaveBeenCalledWith(
      {
        chapters: [
          { chapterId: "product", lessonIds: ["billing"] },
          { chapterId: "foundations", lessonIds: ["boundaries", "sessions"] },
        ],
        courseId: COURSE.id,
      },
      expect.anything(),
    )

    await waitFor(() => {
      expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Sessions", "Product", "Billing"])
    })
  })
})

describe("curriculum moves while a save is pending", () => {
  it("keeps a move made before the save ahead of it lands, and saves the order with every move", async () => {
    const releaseSave = holdSaves()
    const { queryClient, user } = await renderCurriculum()

    await dragWithKeyboard({
      name: "Sessions",
      start: "Insert between Sessions and Product",
      steps: [["{ArrowDown}", "Insert between Product and Billing"]],
      user,
    })
    await dragWithKeyboard({
      name: "Boundaries",
      start: "Insert between Boundaries and Product",
      steps: [["{ArrowDown}", "Insert between Product and Sessions"]],
      user,
    })
    releaseSave()
    await waitFor(() => {
      expect(reorder).toHaveBeenCalledTimes(2)
    })
    await dragWithKeyboard({
      name: "Sessions",
      start: "Insert between Sessions and Billing",
      steps: [["{ArrowDown}", "Insert after Billing"]],
      user,
    })
    releaseSave()
    await waitFor(() => {
      expect(reorder).toHaveBeenCalledTimes(3)
    })
    releaseSave()
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(reorder).toHaveBeenLastCalledWith(
      {
        chapters: [
          { chapterId: "foundations", lessonIds: [] },
          { chapterId: "product", lessonIds: ["boundaries", "billing", "sessions"] },
        ],
        courseId: COURSE.id,
      },
      expect.anything(),
    )
    expect(rowTitles()).toStrictEqual(["Foundations", "Product", "Boundaries", "Billing", "Sessions"])
  })
})

describe("curriculum moves the server refuses while another one waits", () => {
  it("shows the order the server holds once every move is refused", async () => {
    const first = Promise.withResolvers<never>()
    const refusal = new Error(ERROR_CODES.CONFLICT)
    reorder.mockReturnValueOnce(first.promise).mockRejectedValueOnce(refusal)
    const { queryClient, user } = await renderCurriculum()

    await dragWithKeyboard({
      name: "Sessions",
      start: "Insert between Sessions and Product",
      steps: [["{ArrowDown}", "Insert between Product and Billing"]],
      user,
    })
    await dragWithKeyboard({
      name: "Boundaries",
      start: "Insert between Boundaries and Product",
      steps: [["{ArrowDown}", "Insert between Product and Sessions"]],
      user,
    })

    expect(rowTitles()).toStrictEqual(["Foundations", "Product", "Boundaries", "Sessions", "Billing"])

    act(() => {
      first.reject(refusal)
    })
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(toast.error).toHaveBeenCalledTimes(2)
    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Sessions", "Product", "Billing"])
  })
})

describe("curriculum changes while a move is saving", () => {
  it("deletes a lesson only after the move saving ahead of it, and keeps the move on screen", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const releaseSave = holdSaves()
    const { queryClient, user } = await renderCurriculum()

    await dragWithKeyboard({
      name: "Sessions",
      start: "Insert between Sessions and Product",
      steps: [["{ArrowDown}", "Insert between Product and Billing"]],
      user,
    })
    await act(() => vi.runOnlyPendingTimersAsync())
    await user.click(screen.getByRole("button", { name: "Actions for Billing" }))
    await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull()
    })

    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions", "Billing"])

    releaseSave()
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(deleteLesson).toHaveBeenCalledWith({ lessonId: "billing" }, expect.anything())
    expect(toast.error).not.toHaveBeenCalled()
    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions"])
  })
})

describe("curriculum drop in place", () => {
  it("saves nothing when a row is dropped where it already was", async () => {
    const { user } = await renderCurriculum()

    await dragWithKeyboard({ name: "Sessions", start: "Insert between Sessions and Product", steps: [], user })

    await waitFor(() => {
      expect(screen.getByRole("row", { name: "Sessions" })).not.toHaveAttribute("data-dragging")
    })

    expect(reorder).not.toHaveBeenCalled()
    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Sessions", "Product", "Billing"])
  })
})

describe("curriculum video badges", () => {
  it("shows the progress of an upload in this tab and an upload that stopped", async () => {
    const uploads = new Map<string, LocalVideoUpload>([
      ["boundaries", { file: RECORDING, phase: LOCAL_UPLOAD_PHASE.UPLOADING, uploadedBytes: 1 }],
      ["sessions", { error: new Error("offline"), file: RECORDING, phase: LOCAL_UPLOAD_PHASE.FAILED, uploadedBytes: 0 }],
    ])
    localUpload.mockImplementation((lessonId) => uploads.get(lessonId))
    await renderCurriculum()

    expect(screen.getByText("Uploading 25%")).toBeVisible()
    expect(screen.getByText(labels.curriculum.video.status.uploading)).toBeVisible()
  })
})
