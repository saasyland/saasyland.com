import { MutationObserver } from "@tanstack/react-query"
import { act, screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { reorderCurriculumMutation } from "~/src/modules/course/use-cases/reorder-curriculum"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { deleteLessonMutation } from "~/src/modules/lesson/use-cases/delete-lesson"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"

import { useVideoUpload } from "~/src/hooks/courses/use-video-upload"

import { PUBLISHED_COURSE } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/courses"
import {
  CURRICULUM,
  inOrder,
  lessonsOf,
  moveBoundariesAfterSessions,
  moveRow,
  moveSessions,
  renderCurriculum,
  rowTitles,
  withoutLesson,
} from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/curriculum"

import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"

const storedEditor = vi.hoisted(() => vi.fn<() => Course["editor"]>())
const readEditor = vi.hoisted(() => vi.fn<() => Promise<Course["editor"]>>())

vi.mock(import("~/src/modules/course/use-cases/get-course-editor"), async (importOriginal) => {
  const original = await importOriginal()

  return {
    courseEditorQuery: (input: Course["courseIdInput"]) => ({ ...original.courseEditorQuery(input), queryFn: readEditor }),
  }
})

vi.mock(import("~/src/hooks/courses/use-video-upload"), { spy: true })

const readStoredEditor = (): Promise<Course["editor"]> => Promise.resolve(storedEditor())

const reordering = () => vi.spyOn(reorderCurriculumMutation, "mutationFn")

const deleting = () => vi.spyOn(deleteLessonMutation, "mutationFn")

const holdSaves = (): (() => void) => {
  const pending: (() => void)[] = []
  reordering().mockImplementation(({ chapters, courseId }) => {
    const { promise, reject, resolve } = Promise.withResolvers<{ courseId: Course["select"]["id"]; moved: number }>()
    pending.push(() => {
      const named = new Set(chapters.flatMap(({ lessonIds }) => lessonIds))
      if (lessonsOf(storedEditor()).every(({ id }) => named.has(id))) {
        storedEditor.mockReturnValue(inOrder({ chapters, editor: storedEditor() }))
        resolve({ courseId, moved: 1 })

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

const deleteBilling = async (user: Awaited<ReturnType<typeof renderCurriculum>>["user"]): Promise<void> => {
  await act(() => vi.runOnlyPendingTimersAsync())
  await user.click(screen.getByRole("button", { name: "Actions for Billing" }))
  await user.click(await screen.findByRole("menuitem", { name: labels.curriculum.delete }))
  await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: labels.curriculum.delete }))
  await waitFor(() => {
    expect(screen.queryByRole("alertdialog")).toBeNull()
  })
}

beforeEach(() => {
  storedEditor.mockReturnValue(CURRICULUM)
  readEditor.mockImplementation(readStoredEditor)
  reordering().mockImplementation(({ chapters, courseId }) => {
    storedEditor.mockReturnValue(inOrder({ chapters, editor: storedEditor() }))

    return Promise.resolve({ courseId, moved: 2 })
  })
  deleting().mockImplementation(({ lessonId }) => {
    storedEditor.mockReturnValue(withoutLesson({ editor: storedEditor(), lessonId }))

    return Promise.resolve({ id: lessonId })
  })
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  vi.useRealTimers()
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
      expect(reorderCurriculumMutation.mutationFn).toHaveBeenCalledWith(
        {
          chapters: [
            { chapterId: "foundations", lessonIds: ["boundaries"] },
            { chapterId: "product", lessonIds: ["sessions", "billing"] },
          ],
          courseId: PUBLISHED_COURSE.id,
        },
        expect.anything(),
      )
    })

    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions", "Billing"])
  })

  it("moves a chapter with its lessons and puts the order back when the server refuses it", async () => {
    reordering().mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
    const { user } = await renderCurriculum()

    await moveRow({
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

    expect(reorderCurriculumMutation.mutationFn).toHaveBeenCalledWith(
      {
        chapters: [
          { chapterId: "product", lessonIds: ["billing"] },
          { chapterId: "foundations", lessonIds: ["boundaries", "sessions"] },
        ],
        courseId: PUBLISHED_COURSE.id,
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
      expect(reorderCurriculumMutation.mutationFn).toHaveBeenCalledTimes(2)
    })
    await moveRow({
      name: "Sessions",
      start: "Insert between Sessions and Billing",
      steps: [["{ArrowDown}", "Insert after Billing"]],
      user,
    })
    releaseSave()
    await waitFor(() => {
      expect(reorderCurriculumMutation.mutationFn).toHaveBeenCalledTimes(3)
    })
    releaseSave()
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(reorderCurriculumMutation.mutationFn).toHaveBeenLastCalledWith(
      {
        chapters: [
          { chapterId: "foundations", lessonIds: [] },
          { chapterId: "product", lessonIds: ["boundaries", "billing", "sessions"] },
        ],
        courseId: PUBLISHED_COURSE.id,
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
    void new MutationObserver(queryClient, reorderCurriculumMutation).mutate({
      chapters: [],
      courseId: "another-course",
    })
    await waitFor(() => {
      expect(reorderCurriculumMutation.mutationFn).toHaveBeenCalledTimes(2)
    })

    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions", "Billing"])
  })
})

describe("curriculum moves the server refuses while another one waits", () => {
  it("keeps the waiting move on screen when the one ahead of it is refused", async () => {
    const first = Promise.withResolvers<never>()
    const releaseSave = holdSaves()
    reordering().mockReturnValueOnce(first.promise)
    const { queryClient, user } = await renderCurriculum()

    await moveSessions(user)
    await moveBoundariesAfterSessions(user)
    act(() => {
      first.reject(new Error(ERROR_CODES.CONFLICT))
    })
    await waitFor(() => {
      expect(reorderCurriculumMutation.mutationFn).toHaveBeenCalledTimes(2)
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
    reordering().mockReturnValueOnce(first.promise).mockRejectedValueOnce(refusal)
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
    reordering().mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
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
    reordering().mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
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

    expect(deleteLessonMutation.mutationFn).toHaveBeenCalledWith({ lessonId: "billing" }, expect.anything())
    expect(toast.error).not.toHaveBeenCalled()
    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Product", "Sessions"])
  })
})

describe("curriculum moves while a lesson is being deleted", () => {
  it("keeps the move on screen and saves it without the deleted lesson", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const deletion = Promise.withResolvers<void>()
    const releaseSave = holdSaves()
    deleting().mockImplementationOnce(async ({ lessonId }) => {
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
      expect(reorderCurriculumMutation.mutationFn).toHaveBeenCalledOnce()
    })
    await act(() => queryClient.invalidateQueries({ queryKey: courseEditorQuery({ courseId: PUBLISHED_COURSE.id }).queryKey }))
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
    await act(() => queryClient.invalidateQueries({ queryKey: courseEditorQuery({ courseId: PUBLISHED_COURSE.id }).queryKey }))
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
    const deletion = Promise.withResolvers<Pick<Lesson["select"], "id">>()
    const lateRead = Promise.withResolvers<Course["editor"]>()
    deleting().mockReturnValueOnce(deletion.promise)
    readEditor.mockReturnValueOnce(lateRead.promise)
    const { queryClient, user } = await renderCurriculum()

    await moveSessions(user)
    await deleteBilling(user)
    const reading = queryClient.invalidateQueries({ queryKey: courseEditorQuery({ courseId: PUBLISHED_COURSE.id }).queryKey })
    releaseSave()
    await waitFor(() => {
      expect(deleteLessonMutation.mutationFn).toHaveBeenCalledOnce()
    })
    lateRead.resolve(CURRICULUM)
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

    await moveRow({ name: "Sessions", start: "Insert between Sessions and Product", steps: [], user })

    await waitFor(() => {
      expect(screen.getByRole("row", { name: "Sessions" })).not.toHaveAttribute("data-dragging")
    })

    expect(reorderCurriculumMutation.mutationFn).not.toHaveBeenCalled()
    expect(rowTitles()).toStrictEqual(["Foundations", "Boundaries", "Sessions", "Product", "Billing"])
  })
})

describe("curriculum video badges", () => {
  it("shows the progress of an upload in this tab and an upload that stopped", async () => {
    const file = new File(["take"], "take.mp4", { type: "video/mp4" })
    const actions = { cancel: () => Promise.resolve(), start: () => Promise.resolve() }
    const uploads = new Map([
      ["boundaries", { file, phase: VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.UPLOADING, uploadedBytes: 1 }],
      ["sessions", { error: new Error("offline"), file, phase: VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.FAILED, uploadedBytes: 0 }],
    ])
    vi.mocked(useVideoUpload).mockImplementation((lessonId) => ({ ...actions, upload: uploads.get(lessonId) }))
    await renderCurriculum()

    expect(screen.getByText("Uploading 25%")).toBeVisible()
    expect(screen.getByText(labels.curriculum.video.status.uploading)).toBeVisible()
  })
})
