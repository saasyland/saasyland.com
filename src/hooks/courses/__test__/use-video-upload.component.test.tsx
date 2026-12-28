import type { ReactNode } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { COURSE } from "~/src/modules/course/course.constants"
import type { cancelVideoUploadMutation } from "~/src/modules/video-upload/use-cases/cancel-video-upload"
import type { completeVideoUploadMutation } from "~/src/modules/video-upload/use-cases/complete-video-upload"
import type { startVideoUploadMutation } from "~/src/modules/video-upload/use-cases/start-video-upload"
import type { uploadVideoPartMutation } from "~/src/modules/video-upload/use-cases/upload-video-part"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { uploadLessonVideo } from "~/src/modules/video-upload/video-upload.transfer"

import { useVideoUpload } from "~/src/hooks/courses/use-video-upload"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import { COURSE_EDITOR_EVENT, holdCourseEditorChange } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/courses"

const server = vi.hoisted(() => ({
  cancel: vi.fn<NonNullable<typeof cancelVideoUploadMutation.mutationFn>>(),
  complete: vi.fn<NonNullable<typeof completeVideoUploadMutation.mutationFn>>(),
  part: vi.fn<NonNullable<typeof uploadVideoPartMutation.mutationFn>>(),
  start: vi.fn<NonNullable<typeof startVideoUploadMutation.mutationFn>>(),
}))

vi.mock(import("~/src/modules/video-upload/use-cases/start-video-upload"), () => ({
  startVideoUploadMutation: { mutationFn: server.start, mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.START },
}))
vi.mock(import("~/src/modules/video-upload/use-cases/upload-video-part"), () => ({
  uploadVideoPartMutation: { mutationFn: server.part, mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.UPLOAD_PART },
}))
vi.mock(import("~/src/modules/video-upload/use-cases/complete-video-upload"), () => ({
  completeVideoUploadMutation: { mutationFn: server.complete, mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.COMPLETE },
}))
vi.mock(import("~/src/modules/video-upload/use-cases/cancel-video-upload"), () => ({
  cancelVideoUploadMutation: { mutationFn: server.cancel, mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.CANCEL },
}))

const PART_BYTES = 4
const FIRST_PART = 1
const UPLOAD_ID = "upload"
const LESSON_ID = "lesson"

const recording = (): File => new File(["0123456789"], "take.mp4", { type: "video/mp4" })

const partNumbers = (): string[] =>
  server.part.mock.calls.map(([form]) => {
    const partNumber = form.get(VIDEO_UPLOAD.PART.FIELDS.PART_NUMBER)

    return typeof partNumber === "string" ? partNumber : ""
  })

const partSizes = (): number[] =>
  server.part.mock.calls.map(([form]) => {
    const part = form.get(VIDEO_UPLOAD.PART.FIELDS.PART)

    return part instanceof File ? part.size : 0
  })

const renderUpload = (lessonId = LESSON_ID) => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const hook = renderHook(() => useVideoUpload(lessonId), { wrapper })

  return { ...hook, invalidateQueries, queryClient }
}

const leaveEvent = (): Event => {
  const event = new Event("beforeunload", { cancelable: true })
  globalThis.dispatchEvent(event)

  return event
}

beforeEach(() => {
  server.start.mockResolvedValue({ partBytes: PART_BYTES, parts: [], uploadId: UPLOAD_ID })
  server.part.mockImplementation((form) => Promise.resolve({ partNumber: Number(form.get(VIDEO_UPLOAD.PART.FIELDS.PART_NUMBER)) }))
  server.complete.mockResolvedValue({ uploadId: UPLOAD_ID })
  server.cancel.mockResolvedValue({ uploadId: UPLOAD_ID })
})

describe(useVideoUpload, () => {
  it("sends the file in parts, completes it and refreshes the course", async () => {
    const { invalidateQueries, result } = renderUpload()
    const file = recording()

    await act(() => result.current.start(file))

    expect(server.start).toHaveBeenCalledWith(
      { fileName: "take.mp4", lastModified: file.lastModified, lessonId: LESSON_ID, sizeBytes: 10 },
      expect.anything(),
    )
    expect(partNumbers().toSorted(codeUnitOrder)).toStrictEqual(["1", "2", "3"])
    expect(partSizes().toSorted((first, second) => first - second)).toStrictEqual([2, 4, 4])
    expect(server.complete).toHaveBeenCalledWith({ uploadId: UPLOAD_ID }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })
    expect(result.current.upload).toBeUndefined()
  })

  it("completes an upload only after a curriculum change saving ahead of it, and refetches the course once, after both", async () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const { events, release } = holdCourseEditorChange(queryClient)
    server.complete.mockImplementation(() => {
      events.push(COURSE_EDITOR_EVENT.WRITTEN)

      return Promise.resolve({ uploadId: UPLOAD_ID })
    })

    const uploading = uploadLessonVideo({ file: recording(), lessonId: LESSON_ID, queryClient })
    await waitFor(() => {
      expect(queryClient.isMutating({ mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.COMPLETE })).toBe(1)
    })
    await release()
    await uploading

    expect(events).toStrictEqual([COURSE_EDITOR_EVENT.CHANGE_SAVED, COURSE_EDITOR_EVENT.WRITTEN, COURSE_EDITOR_EVENT.REFETCHED])
  })

  it("shows the bytes sent, warns before leaving the page and resumes from the parts the server has", async () => {
    server.start.mockResolvedValue({ partBytes: PART_BYTES, parts: [1], uploadId: UPLOAD_ID })
    const pending = Promise.withResolvers<{ partNumber: number }>()
    server.part.mockReturnValueOnce(pending.promise)
    const { result } = renderUpload()

    let upload = Promise.resolve()
    act(() => {
      upload = result.current.start(recording())
    })

    await waitFor(() => {
      expect(result.current.upload).toMatchObject({
        phase: VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.UPLOADING,
        uploadId: UPLOAD_ID,
        uploadedBytes: 6,
      })
    })

    expect(leaveEvent().defaultPrevented).toBe(true)
    expect(partNumbers().toSorted(codeUnitOrder)).toStrictEqual(["2", "3"])

    await act(async () => {
      pending.resolve({ partNumber: 2 })
      await upload
    })

    expect(result.current.upload).toBeUndefined()
    expect(leaveEvent().defaultPrevented).toBe(false)
  })

  it("cancels an upload under way on the server and forgets it", async () => {
    const pending = Promise.withResolvers<{ partNumber: number }>()
    server.part.mockReturnValue(pending.promise)
    const { invalidateQueries, result } = renderUpload()

    let upload = Promise.resolve()
    act(() => {
      upload = result.current.start(recording())
    })
    await waitFor(() => {
      expect(result.current.upload?.uploadId).toBe(UPLOAD_ID)
    })

    await act(() => result.current.cancel(undefined))
    await act(async () => {
      pending.resolve({ partNumber: 1 })
      await upload
    })

    expect(server.cancel).toHaveBeenCalledWith({ uploadId: UPLOAD_ID }, expect.anything())
    expect(server.complete).not.toHaveBeenCalled()
    expect(result.current.upload).toBeUndefined()
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })
  })

  it("cancels an upload this page did not start", async () => {
    const { result } = renderUpload("other-lesson")

    await act(() => result.current.cancel("stored-upload"))

    expect(server.cancel).toHaveBeenCalledWith({ uploadId: "stored-upload" }, expect.anything())
  })

  it("starts over when another file replaces an upload under way", async () => {
    const pending = Promise.withResolvers<{ partNumber: number }>()
    server.part.mockReturnValueOnce(pending.promise)
    const { queryClient, result } = renderUpload()

    let first = Promise.resolve()
    act(() => {
      first = result.current.start(recording())
    })
    await waitFor(() => {
      expect(server.part).toHaveBeenCalledWith(expect.any(FormData), expect.anything())
    })
    await act(() => uploadLessonVideo({ file: recording(), lessonId: LESSON_ID, queryClient }))
    await act(async () => {
      pending.resolve({ partNumber: 1 })
      await first
    })

    expect(server.start).toHaveBeenCalledTimes(2)
    expect(result.current.upload).toBeUndefined()
  })
})

describe("useVideoUpload when a part fails", () => {
  it("tries a failed part again after a pause", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    server.part.mockRejectedValueOnce(new Error(ERROR_CODES.INTERNAL_ERROR))
    const { result } = renderUpload()

    let upload = Promise.resolve()
    act(() => {
      upload = result.current.start(recording())
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(VIDEO_UPLOAD.RETRY_DELAY_MS)
      await upload
    })

    expect(server.part).toHaveBeenCalledTimes(4)
    expect(server.complete).toHaveBeenCalledOnce()
  })

  it("stops after the last attempt and keeps the file so the upload can continue", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    server.part.mockRejectedValue(new Error(ERROR_CODES.INTERNAL_ERROR))
    const { result } = renderUpload()
    const file = recording()

    let upload = Promise.resolve()
    act(() => {
      upload = result.current.start(file)
    })
    await act(async () => {
      await vi.runAllTimersAsync()
      await upload
    })

    expect(result.current.upload).toMatchObject({
      error: new Error(ERROR_CODES.INTERNAL_ERROR),
      file,
      phase: VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.FAILED,
    })
    expect(server.complete).not.toHaveBeenCalled()
    expect(leaveEvent().defaultPrevented).toBe(false)

    await act(() => result.current.cancel(undefined))
  })

  it("reports a stopped upload only once the parts still being sent are stored, so they count when it continues", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const firstPart = Promise.withResolvers<{ partNumber: number }>()
    server.part.mockReturnValueOnce(firstPart.promise).mockRejectedValue(new Error(ERROR_CODES.INTERNAL_ERROR))
    const { result } = renderUpload()

    let upload = Promise.resolve()
    act(() => {
      upload = result.current.start(recording())
    })
    await act(async () => {
      await vi.runAllTimersAsync()
    })

    expect(server.part.mock.calls.map(([form]) => form.get(VIDEO_UPLOAD.PART.FIELDS.PART_NUMBER)).at(0)).toBe(String(FIRST_PART))
    expect(result.current.upload).toMatchObject({ phase: VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.UPLOADING, uploadedBytes: 0 })
    expect(leaveEvent().defaultPrevented).toBe(true)

    await act(async () => {
      firstPart.resolve({ partNumber: FIRST_PART })
      await upload
    })

    expect(result.current.upload).toMatchObject({
      error: new Error(ERROR_CODES.INTERNAL_ERROR),
      phase: VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.FAILED,
      uploadedBytes: PART_BYTES,
    })
    expect(leaveEvent().defaultPrevented).toBe(false)

    await act(() => result.current.cancel(undefined))
  })

  it("keeps a failure that is not an error readable", async () => {
    server.start.mockRejectedValueOnce("offline")
    const { result } = renderUpload()

    await act(() => result.current.start(recording()))

    expect(result.current.upload).toMatchObject({
      error: new Error("offline"),
      phase: VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.FAILED,
      uploadedBytes: 0,
    })

    await act(() => result.current.cancel(undefined))
  })
})
