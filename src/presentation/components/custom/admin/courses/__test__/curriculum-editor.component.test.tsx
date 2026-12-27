import { MutationObserver } from "@tanstack/react-query"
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
import { LOCAL_UPLOAD_PHASE } from "~/src/modules/video-upload/video-upload.constants"
import type { LocalVideoUpload } from "~/src/modules/video-upload/video-upload.transfer"

import { adminQueryClient, renderAdminRoute } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { COURSE } from "~/src/presentation/components/custom/admin/courses/__test__/courses.fixtures"
import { CurriculumEditor } from "~/src/presentation/components/custom/admin/courses/curriculum-editor"

import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"

const reorder = vi.hoisted(() => vi.fn<NonNullable<typeof reorderCurriculumMutation.mutationFn>>())
const deleteLesson = vi.hoisted(() => vi.fn<NonNullable<typeof deleteLessonMutation.mutationFn>>())
const storedEditor = vi.hoisted(() => vi.fn<() => Course["editor"]>())
const readEditor = vi.hoisted(() => vi.fn<() => Promise<Course["editor"]>>())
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
      queryFn: readEditor,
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

const storedLessons = (): Course["editorLesson"][] => storedEditor().chapters.flatMap(({ lessons }) => lessons)

const editorInOrder = ({ chapters }: Course["reorderCurriculum"]): Course["editor"] => ({
  ...EDITOR,
  chapters: chapters.flatMap(({ chapterId, lessonIds }, chapterIndex) =>
    EDITOR.chapters
      .filter(({ id }) => id === chapterId)
      .map((stored) =>
        Object.assign(structuredClone(stored), {
          lessons: lessonIds
            .flatMap((lessonId) => storedLessons().filter(({ id }) => id === lessonId))
            .map((item, lessonIndex) => Object.assign(structuredClone(item), { chapterId, position: lessonIndex + FIRST_POSITION })),
          position: chapterIndex + FIRST_POSITION,
        }),
      ),
  ),
})

const namesEveryLesson = ({ chapters }: Course["reorderCurriculum"]): boolean => {
  const named = new Set(chapters.flatMap(({ lessonIds }) => lessonIds))

  return storedLessons().every(({ id }) => named.has(id))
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
      if (namesEveryLesson(input)) {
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

const moveSessions = (user: ReturnType<typeof userEvent.setup>): Promise<void> =>
  dragWithKeyboard({
    name: "Sessions",
    start: "Insert between Sessions and Product",
    steps: [["{ArrowDown}", "Insert between Product and Billing"]],
    user,
  })

const moveBoundariesAfterSessions = (user: ReturnType<typeof userEvent.setup>): Promise<void> =>
  dragWithKeyboard({
    name: "Boundaries",
    start: "Insert between Boundaries and Product",
    steps: [["{ArrowDown}", "Insert between Product and Sessions"]],
    user,
  })

const deleteBilling = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await act(() => vi.runOnlyPendingTimersAsync())
  await user.click(screen.getByRole("button", { name: "Actions for Billing" }))
  await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull()
  })
}

beforeEach(() => {
  storedEditor.mockReturnValue(EDITOR)
  readEditor.mockReset().mockImplementation(() => Promise.resolve(storedEditor()))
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

    await moveSessions(user)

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

    await moveSessions(user)
    await moveBoundariesAfterSessions(user)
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

describe("curriculum moves in two courses", () => {
  it("keeps the move of this course on screen while a move in another course waits", async () => {
    holdSaves()
    const { queryClient, user } = await renderCurriculum()

    await moveSessions(user)
    void new MutationObserver(queryClient, { mutationFn: reorder, mutationKey: COURSE_MUTATION_KEYS.REORDER_CURRICULUM }).mutate({
      chapters: [],
      courseId: "another-course",
    })
    await waitFor(() => {
      expect(reorder).toHaveBeenCalledTimes(2)
    })

    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions", "Billing"])
  })
})

describe("curriculum moves the server refuses while another one waits", () => {
  it("keeps the waiting move on screen when the one ahead of it is refused", async () => {
    const first = Promise.withResolvers<never>()
    const releaseSave = holdSaves()
    reorder.mockReturnValueOnce(first.promise)
    const { queryClient, user } = await renderCurriculum()

    await moveSessions(user)
    await moveBoundariesAfterSessions(user)
    act(() => {
      first.reject(new Error(ERROR_CODES.CONFLICT))
    })
    await waitFor(() => {
      expect(reorder).toHaveBeenCalledTimes(2)
    })

    expect(toast.error).toHaveBeenCalledOnce()
    expect(rowTitles()).toStrictEqual(["Foundations", "Product", "Boundaries", "Sessions", "Billing"])

    releaseSave()
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(toast.error).toHaveBeenCalledOnce()
    expect(rowTitles()).toStrictEqual(["Foundations", "Product", "Boundaries", "Sessions", "Billing"])
  })

  it("shows the order the server holds once every move is refused", async () => {
    const first = Promise.withResolvers<never>()
    const refusal = new Error(ERROR_CODES.CONFLICT)
    reorder.mockReturnValueOnce(first.promise).mockRejectedValueOnce(refusal)
    const { queryClient, user } = await renderCurriculum()

    await moveSessions(user)
    await moveBoundariesAfterSessions(user)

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

describe("curriculum moves when the course cannot be read again", () => {
  it("shows the order from before the move as soon as its save fails, and keeps it when the read fails too", async () => {
    const read = Promise.withResolvers<never>()
    readEditor.mockReturnValueOnce(read.promise)
    reorder.mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
    const { queryClient, user } = await renderCurriculum()

    await moveSessions(user)
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.CONFLICT)
    })
    await waitFor(() => {
      expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Sessions", "Product", "Billing"])
    })

    expect(queryClient.isFetching()).toBe(1)

    read.reject(new Error("offline"))
    await waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })

    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Sessions", "Product", "Billing"])
  })

  it("keeps a move the server has saved, and only that one when the next is refused", async () => {
    readEditor.mockRejectedValue(new Error("offline"))
    const releaseSave = holdSaves()
    const { queryClient, user } = await renderCurriculum()

    await moveSessions(user)
    await moveBoundariesAfterSessions(user)
    reorder.mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
    releaseSave()
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(toast.error).toHaveBeenCalledOnce()
    expect(readEditor).toHaveBeenCalledOnce()
    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions", "Billing"])
  })
})

describe("curriculum changes while a move is saving", () => {
  it("deletes a lesson only after the move saving ahead of it, and keeps the move on screen", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const releaseSave = holdSaves()
    const { queryClient, user } = await renderCurriculum()

    await moveSessions(user)
    await deleteBilling(user)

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

describe("curriculum moves while a lesson is being deleted", () => {
  it("keeps the move on screen and saves it without the deleted lesson", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const deletion = Promise.withResolvers<void>()
    const releaseSave = holdSaves()
    deleteLesson.mockImplementationOnce(async ({ lessonId }) => {
      await deletion.promise
      storedEditor.mockReturnValue(withoutLesson({ editor: storedEditor(), lessonId }))

      return { id: lessonId }
    })

    const { queryClient, user } = await renderCurriculum()

    await deleteBilling(user)
    await act(() => vi.runOnlyPendingTimersAsync())
    await moveSessions(user)
    deletion.resolve()
    await waitFor(() => {
      expect(reorder).toHaveBeenCalledOnce()
    })
    await act(() => queryClient.invalidateQueries({ queryKey: courseEditorQuery({ courseId: COURSE.id }).queryKey }))
    await act(() => vi.runOnlyPendingTimersAsync())

    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions"])

    releaseSave()
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(toast.error).not.toHaveBeenCalled()
    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions"])
  })
})

describe("curriculum reads while a move is saving", () => {
  it("keeps the move on screen when the course is read before the move is saved", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const releaseSave = holdSaves()
    const { queryClient, user } = await renderCurriculum()

    await moveSessions(user)
    await act(() => queryClient.invalidateQueries({ queryKey: courseEditorQuery({ courseId: COURSE.id }).queryKey }))
    await act(() => vi.runOnlyPendingTimersAsync())

    expect(readEditor).toHaveBeenCalledOnce()
    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions", "Billing"])

    releaseSave()
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions", "Billing"])
  })

  it("keeps a saved move while a lesson is deleted, also when a read from before the save answers late", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const releaseSave = holdSaves()
    const deletion = Promise.withResolvers<Awaited<ReturnType<typeof deleteLesson>>>()
    const lateRead = Promise.withResolvers<Course["editor"]>()
    deleteLesson.mockReturnValueOnce(deletion.promise)
    readEditor.mockReturnValueOnce(lateRead.promise)
    const { queryClient, user } = await renderCurriculum()

    await moveSessions(user)
    await deleteBilling(user)
    const reading = queryClient.invalidateQueries({ queryKey: courseEditorQuery({ courseId: COURSE.id }).queryKey })
    releaseSave()
    await waitFor(() => {
      expect(deleteLesson).toHaveBeenCalledOnce()
    })
    lateRead.resolve(EDITOR)
    await reading
    await act(() => vi.runOnlyPendingTimersAsync())

    expect(queryClient.isMutating()).toBe(1)
    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions", "Billing"])

    deletion.resolve({ id: "billing" })
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })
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
