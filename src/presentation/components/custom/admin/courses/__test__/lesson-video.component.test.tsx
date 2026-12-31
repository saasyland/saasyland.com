import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { HTTP } from "~/src/modules/_core/constants/http"
import { COURSE } from "~/src/modules/course/course.constants"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { removeLessonVideoMutation } from "~/src/modules/lesson/use-cases/remove-lesson-video"
import { setLessonFormatMutation } from "~/src/modules/lesson/use-cases/set-lesson-format"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import type { Video } from "~/src/modules/video/video.types"

import { useVideoUpload } from "~/src/hooks/courses/use-video-upload"

import { fileInput } from "~/src/lib/testing/lib/file-input"
import { present } from "~/src/lib/testing/lib/present"

import { EDITED_LESSON, PLAYBACK, RECORDING } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-editor"
import {
  QUEUED_UPLOAD,
  recording,
  renderLessonVideo,
} from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/lesson-video"

import validations from "~/messages/en-US/course.validations.json"
import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"

vi.mock(import("~/src/hooks/courses/use-video-upload"), { spy: true })
vi.mock(import("~/src/presentation/components/custom/courses/recording-player"), () => ({
  RecordingPlayer: ({ playback }: { readonly playback: Video["playback"] }) => <div data-src={playback.src} data-testid="video-player" />,
}))

const copy = labels.lessonEditor.video
const UNSUPPORTED_TYPE = "Choose a recording in one of these formats: M4V, MKV, MOV, MP4, or WebM."

const start = vi.fn<(file: File) => Promise<void>>()

const droppedFile = (file: File) => ({
  files: [file],
  items: [{ getAsFile: () => file, kind: "file", type: file.type, webkitGetAsEntry: () => ({ isFile: true }) }],
  types: ["Files"],
})

const drop = (dropped: object): void => {
  const zone = present(document.querySelector("[data-slot=video-drop-zone]"))
  const dataTransfer = { dropEffect: "none", effectAllowed: "all", ...dropped }

  fireEvent.dragEnter(zone, { dataTransfer })
  fireEvent.dragOver(zone, { dataTransfer })
  fireEvent.drop(zone, { dataTransfer })
}

beforeEach(() => {
  vi.mocked(useVideoUpload).mockReturnValue({ cancel: () => Promise.resolve(), start, upload: undefined })
  vi.spyOn(removeLessonVideoMutation, "mutationFn").mockResolvedValue({ deleted: true, lessonId: EDITED_LESSON.id })
  vi.spyOn(setLessonFormatMutation, "mutationFn").mockResolvedValue({ format: LESSON.FORMAT.TEXT, id: EDITED_LESSON.id })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("lesson video without a video", () => {
  it("uploads a recording chosen in the drop zone and refuses a file that is not one", async () => {
    await renderLessonVideo()
    const user = userEvent.setup({ applyAccept: false, delay: null })

    expect(screen.getByRole("button", { name: copy.drop.label })).toBeVisible()
    expect(screen.getByText(copy.drop.title)).toBeVisible()
    expect(
      screen.getByText("M4V, MKV, MOV, MP4, or WebM up to 10 GB. Large files upload in parts and pick up where they stopped."),
    ).toBeVisible()

    await user.upload(fileInput(), new File(["%PDF"], "notes.pdf"))

    expect(screen.getByText(UNSUPPORTED_TYPE)).toBeVisible()
    expect(start).not.toHaveBeenCalled()

    const file = recording()
    await user.upload(fileInput(), file)

    expect(screen.queryByText(UNSUPPORTED_TYPE)).toBeNull()
    expect(start).toHaveBeenCalledWith(file)
  })

  it("uploads a recording dropped on the zone, and refuses one over the size limit", async () => {
    await renderLessonVideo()

    const large = recording("large.mp4")
    Object.defineProperty(large, "size", { value: VIDEO_UPLOAD.MAX_GIGABYTES * FILE_SIZE.BYTES_PER_GIGABYTE + 1 })
    drop(droppedFile(large))

    await expect(
      screen.findByText(matchableText({ message: validations.videoTooLarge, values: { videoMaxGigabytes: 10 } })),
    ).resolves.toBeVisible()

    const file = recording()
    drop(droppedFile(file))
    await waitFor(() => {
      expect(start).toHaveBeenCalledWith(file)
    })
  })

  it("ignores dropped text, and uploads the recording dropped after it", async () => {
    await renderLessonVideo()

    drop({ getData: () => "notes", items: [{ kind: "string", type: HTTP.CONTENT_TYPE.PLAIN_TEXT }], types: [HTTP.CONTENT_TYPE.PLAIN_TEXT] })

    const file = recording()
    drop(droppedFile(file))
    await waitFor(() => {
      expect(start).toHaveBeenCalledExactlyOnceWith(file)
    })

    expect(screen.queryByText(UNSUPPORTED_TYPE)).toBeNull()
  })

  it("makes the lesson a text lesson, and offers a video from the library", async () => {
    const { user } = await renderLessonVideo()

    expect(screen.getByText(copy.noVideo.description)).toBeVisible()

    await user.click(screen.getByRole("switch", { name: copy.noVideo.label }))

    await waitFor(() => {
      expect(setLessonFormatMutation.mutationFn).toHaveBeenCalledWith(
        { format: LESSON.FORMAT.TEXT, lessonId: EDITED_LESSON.id },
        expect.anything(),
      )
    })

    expect(screen.getByRole("button", { name: copy.picker.open })).toBeVisible()
  })

  it("explains a refused change of format", async () => {
    vi.spyOn(setLessonFormatMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.CONFLICT.code))
    const { user } = await renderLessonVideo()

    await user.click(screen.getByRole("switch", { name: copy.noVideo.label }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.CONFLICT)
    })
  })
})

describe("text lesson", () => {
  it("says the lesson has no video and turns it back into a video lesson", async () => {
    vi.spyOn(setLessonFormatMutation, "mutationFn").mockResolvedValue({ format: LESSON.FORMAT.VIDEO, id: EDITED_LESSON.id })
    const { invalidateQueries, user } = await renderLessonVideo({ format: LESSON.FORMAT.TEXT })

    expect(screen.getByText(copy.text)).toBeVisible()
    expect(screen.queryByRole("button", { name: copy.drop.label })).toBeNull()
    expect(screen.queryByRole("button", { name: copy.picker.open })).toBeNull()

    const toggle = screen.getByRole("switch", { name: copy.noVideo.label })

    expect(toggle).toBeChecked()

    await user.click(toggle)

    await waitFor(() => {
      expect(setLessonFormatMutation.mutationFn).toHaveBeenCalledWith(
        { format: LESSON.FORMAT.VIDEO, lessonId: EDITED_LESSON.id },
        expect.anything(),
      )
    })

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })
  })
})

describe("lesson with a video", () => {
  it("plays the video and describes it, and keeps the lesson a video lesson", async () => {
    await renderLessonVideo({ video: { ...RECORDING, captionLocales: [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.PL_PL] } })

    await expect(screen.findByTestId("video-player")).resolves.toHaveAttribute("data-src", PLAYBACK.src)
    expect(screen.getByText(RECORDING.title, { selector: "p" })).toBeVisible()
    expect(screen.getByText("2:05 · 1920×1080 · 48 MB")).toBeVisible()
    expect(screen.getByText("Captions: en-US and pl-PL")).toBeVisible()
    expect(screen.getByText(copy.ready)).toBeVisible()
    expect(screen.getByRole("switch", { name: copy.noVideo.label })).toBeDisabled()
    expect(screen.getByText(copy.noVideo.locked)).toBeVisible()
    expect(screen.queryByRole("button", { name: copy.drop.label })).toBeNull()
  })

  it("shows a skeleton until the signed playback arrives", async () => {
    await renderLessonVideo({ video: { ...RECORDING, captionLocales: [], id: "video-unsigned" } })

    expect(screen.queryByTestId("video-player")).toBeNull()
    expect(screen.queryByText(/Captions/u)).toBeNull()
  })

  it("replaces the video with a new recording", async () => {
    const { user } = await renderLessonVideo({ video: RECORDING })

    const file = recording()
    await user.upload(fileInput(), file)

    expect(start).toHaveBeenCalledWith(file)
  })

  it.each([
    { opener: "the drop zone", video: null },
    { opener: "the replace button", video: RECORDING },
  ])("starts nothing when the file dialog of $opener closes without a file", async ({ video }) => {
    await renderLessonVideo({ video })

    fireEvent.change(fileInput(), { target: { files: [] } })

    expect(start).not.toHaveBeenCalled()
  })

  it("deletes a video only this lesson uses", async () => {
    const { user } = await renderLessonVideo({ video: RECORDING })

    await user.click(screen.getByRole("button", { name: copy.remove }))
    const dialog = await screen.findByRole("alertdialog")

    expect(within(dialog).getByText(copy.removeTitle)).toBeVisible()

    await user.click(within(dialog).getByRole("button", { name: copy.remove }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(copy.removed)
    })

    expect(removeLessonVideoMutation.mutationFn).toHaveBeenCalledWith({ lessonId: EDITED_LESSON.id }, expect.anything())
  })

  it("takes a shared video off the lesson only", async () => {
    vi.spyOn(removeLessonVideoMutation, "mutationFn").mockResolvedValue({ deleted: false, lessonId: EDITED_LESSON.id })
    const { user } = await renderLessonVideo({ video: { ...RECORDING, lessonCount: 3 } })

    await user.click(screen.getByRole("button", { name: copy.detach }))
    const dialog = await screen.findByRole("alertdialog")

    expect(within(dialog).getByText("“Boundaries take” stays on the 2 other lessons that use it.")).toBeVisible()

    await user.click(within(dialog).getByRole("button", { name: copy.detach }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(copy.detached)
    })
  })

  it("explains a failed removal", async () => {
    vi.spyOn(removeLessonVideoMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.FORBIDDEN.code))
    const { user } = await renderLessonVideo({ video: RECORDING })

    await user.click(screen.getByRole("button", { name: copy.remove }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: copy.remove }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.FORBIDDEN)
    })
  })

  it("keeps playing the current video while its replacement waits for the encoder", async () => {
    await renderLessonVideo({ upload: QUEUED_UPLOAD, video: RECORDING })

    expect(screen.getByText(RECORDING.title, { selector: "p" })).toBeVisible()
    expect(screen.getByText(copy.queued)).toBeVisible()
    expect(screen.queryByRole("button", { name: copy.replace })).toBeNull()
    expect(screen.queryByRole("button", { name: copy.picker.open })).toBeNull()
  })
})
