import { screen, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { COURSE } from "~/src/modules/course/course.constants"
import { retryVideoUploadMutation } from "~/src/modules/video-upload/use-cases/retry-video-upload"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"

import { useVideoUpload } from "~/src/hooks/courses/use-video-upload"

import { fileInput } from "~/src/lib/testing/lib/file-input"

import {
  QUEUED_UPLOAD,
  recording,
  renderLessonVideo,
} from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/lesson-video"

import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"

vi.mock(import("~/src/hooks/courses/use-video-upload"), { spy: true })

const copy = labels.lessonEditor.video

const cancel = vi.fn<(uploadId?: string) => Promise<void>>()
const start = vi.fn<(file: File) => Promise<void>>()

beforeEach(() => {
  vi.mocked(useVideoUpload).mockReturnValue({ cancel, start, upload: undefined })
  vi.spyOn(retryVideoUploadMutation, "mutationFn").mockResolvedValue({ uploadId: QUEUED_UPLOAD.id })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("upload in this tab", () => {
  it("shows the progress and cancels the upload", async () => {
    vi.mocked(useVideoUpload).mockReturnValue({
      cancel,
      start,
      upload: { file: recording(), phase: VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.UPLOADING, uploadId: QUEUED_UPLOAD.id, uploadedBytes: 2 },
    })
    const { user } = await renderLessonVideo()

    expect(screen.getByRole("progressbar", { name: "Uploading take.mp4" })).toHaveAttribute("aria-valuetext", "0 kB of 0 kB")
    expect(screen.getByText(copy.keepOpen)).toBeVisible()
    expect(screen.queryByRole("button", { name: copy.drop.label })).toBeNull()
    expect(screen.getByRole("switch", { name: copy.noVideo.label })).toBeDisabled()

    await user.click(screen.getByRole("button", { name: copy.cancel }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(copy.cancelled)
    })

    expect(cancel).toHaveBeenCalledWith(QUEUED_UPLOAD.id)
  })

  it("explains a cancellation that failed", async () => {
    cancel.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND.code))
    vi.mocked(useVideoUpload).mockReturnValue({
      cancel,
      start,
      upload: { file: recording(), phase: VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.UPLOADING, uploadedBytes: 0 },
    })
    const { user } = await renderLessonVideo()

    await user.click(screen.getByRole("button", { name: copy.cancel }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })

  it("says why an upload stopped and continues it with the same file", async () => {
    const file = recording()
    vi.mocked(useVideoUpload).mockReturnValue({
      cancel,
      start,
      upload: { error: new Error(ERROR_CODES.INTERNAL_ERROR.code), file, phase: VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.FAILED, uploadedBytes: 0 },
    })
    const { user } = await renderLessonVideo()

    expect(screen.getByRole("alert")).toHaveTextContent(`The upload stopped: ${errors.codes.INTERNAL_ERROR}`)
    expect(screen.queryByText(copy.keepOpen)).toBeNull()

    await user.click(screen.getByRole("button", { name: copy.resumeUpload }))

    expect(start).toHaveBeenCalledWith(file)
  })
})

describe("upload stored on the server", () => {
  it("continues an interrupted upload with the file chosen again", async () => {
    const { user } = await renderLessonVideo({
      upload: { ...QUEUED_UPLOAD, status: VIDEO_UPLOAD.STATUS.UPLOADING, uploadedBytes: 10_000_000 },
    })

    expect(screen.getByRole("progressbar", { name: "Uploading take-2.mp4" })).toHaveAttribute("aria-valuetext", "10 MB of 30 MB")
    expect(screen.getByText("The upload of take-2.mp4 stopped before it finished. Choose the same file to continue it.")).toBeVisible()

    const file = recording("take-2.mp4")
    await user.upload(fileInput(), file)

    expect(start).toHaveBeenCalledWith(file)
  })

  it("shows the encoder command while the upload waits for it", async () => {
    const { user } = await renderLessonVideo({ upload: QUEUED_UPLOAD })

    expect(screen.getByText(copy.queued)).toBeVisible()
    expect(screen.getByText(`bun run video:encode:${import.meta.env.MODE}`)).toBeVisible()

    await user.click(screen.getByRole("button", { name: copy.cancel }))

    expect(cancel).toHaveBeenCalledWith(QUEUED_UPLOAD.id)
  })

  it("shows that the upload is being encoded", async () => {
    await renderLessonVideo({ upload: { ...QUEUED_UPLOAD, status: VIDEO_UPLOAD.STATUS.ENCODING } })

    expect(screen.getByRole("progressbar", { name: "Encoding take-2.mp4" })).toBeVisible()
    expect(screen.getByText(copy.encodingHint)).toBeVisible()
  })

  it.each([
    { failure: VIDEO_UPLOAD.FAILURE.UNREADABLE, message: "FFmpeg could not read take-2.mp4 as a video. Upload another recording." },
    { failure: null, message: "FFmpeg stopped before take-2.mp4 was encoded. Encode it again, or upload another recording." },
  ])("explains a failed encoding ($failure) and encodes it again", async ({ failure, message }) => {
    const { invalidateQueries, user } = await renderLessonVideo({
      upload: { ...QUEUED_UPLOAD, failure, status: VIDEO_UPLOAD.STATUS.FAILED },
    })

    expect(screen.getByText(copy.failed)).toBeVisible()
    expect(screen.getByRole("alert")).toHaveTextContent(message)
    expect(screen.getByRole("button", { name: copy.uploadAnother })).toBeVisible()

    await user.click(screen.getByRole("button", { name: copy.retry }))

    await waitFor(() => {
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })
    })

    expect(retryVideoUploadMutation.mutationFn).toHaveBeenCalledWith({ uploadId: QUEUED_UPLOAD.id }, expect.anything())
  })

  it("explains a refused retry of a failed encoding", async () => {
    vi.spyOn(retryVideoUploadMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.CONFLICT.code))
    const { user } = await renderLessonVideo({ upload: { ...QUEUED_UPLOAD, status: VIDEO_UPLOAD.STATUS.FAILED } })

    await user.click(screen.getByRole("button", { name: copy.retry }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.CONFLICT)
    })
  })

  it("starts over with another recording after a failed encoding", async () => {
    const { user } = await renderLessonVideo({ upload: { ...QUEUED_UPLOAD, status: VIDEO_UPLOAD.STATUS.FAILED } })
    const file = recording("take-3.mp4")

    await user.upload(fileInput(), file)

    expect(start).toHaveBeenCalledWith(file)
  })
})
