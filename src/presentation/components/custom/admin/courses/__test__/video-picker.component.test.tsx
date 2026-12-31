import { screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { replaceLessonVideoMutation } from "~/src/modules/lesson/use-cases/replace-lesson-video"
import { deleteVideoMutation } from "~/src/modules/video/use-cases/delete-video"
import { getVideosPageQuery } from "~/src/modules/video/use-cases/get-videos"
import { VIDEO } from "~/src/modules/video/video.constants"

import { fill } from "~/src/lib/testing/lib/fill"

import { EDITED_LESSON, RECORDING } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-editor"
import { renderLessonVideo } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/lesson-video"

import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"

const copy = labels.lessonEditor.video

const openPicker = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: copy.picker.open }))
  const dialog = await screen.findByRole("dialog", { name: copy.picker.title })

  return within(dialog)
}

beforeEach(() => {
  vi.spyOn(deleteVideoMutation, "mutationFn").mockResolvedValue({ id: "video-spare" })
  vi.spyOn(replaceLessonVideoMutation, "mutationFn").mockResolvedValue({ id: EDITED_LESSON.id })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("video picker", () => {
  it("marks only the video being put on the lesson while it saves", async () => {
    const { promise, resolve } = Promise.withResolvers<{ id: string }>()
    vi.spyOn(replaceLessonVideoMutation, "mutationFn").mockReturnValue(promise)
    const { user } = await renderLessonVideo()

    const picker = await openPicker(user)
    const spare = picker.getByRole("button", { name: "Use Spare take" })
    await user.click(spare)

    await waitFor(() => {
      expect(spare).toHaveAttribute("data-pending", "true")
    })

    expect(picker.getByRole("button", { name: "Use Boundaries take" })).not.toHaveAttribute("data-pending")

    resolve({ id: EDITED_LESSON.id })
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(copy.picker.used)
    })
  })

  it("lists the encoded videos with their use and puts one on the lesson", async () => {
    const { user } = await renderLessonVideo()

    const picker = await openPicker(user)

    expect(picker.getByText("Used in 1 lesson")).toBeVisible()
    expect(picker.getByText("Not used by any lesson")).toBeVisible()

    await user.click(picker.getByRole("button", { name: "Use Spare take" }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(copy.picker.used)
    })

    expect(replaceLessonVideoMutation.mutationFn).toHaveBeenCalledWith(
      { lessonId: EDITED_LESSON.id, videoId: "video-spare" },
      expect.anything(),
    )

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: copy.picker.title })).toBeNull()
    })
  })

  it("marks the lesson's own video and finds videos by title", async () => {
    const { user } = await renderLessonVideo({ video: RECORDING })

    const picker = await openPicker(user)

    expect(picker.getByRole("button", { name: "Use Boundaries take" })).toBeDisabled()
    expect(picker.getByText(copy.picker.current)).toBeVisible()

    await fill({ field: picker.getByRole("searchbox", { name: copy.picker.search }), text: "spare", user })

    expect(picker.queryByText(RECORDING.title)).toBeNull()

    await user.clear(picker.getByRole("searchbox", { name: copy.picker.search }))
    await fill({ field: picker.getByRole("searchbox", { name: copy.picker.search }), text: "nothing", user })

    expect(picker.getByText("No video matches “nothing”.")).toBeVisible()
  })

  it("deletes a video no lesson uses", async () => {
    const { user } = await renderLessonVideo()

    const picker = await openPicker(user)

    expect(picker.queryByRole("button", { name: "Delete Boundaries take" })).toBeNull()

    await user.click(picker.getByRole("button", { name: "Delete Spare take" }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: copy.picker.confirmDelete }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("“Spare take” was deleted")
    })

    expect(deleteVideoMutation.mutationFn).toHaveBeenCalledWith({ videoId: "video-spare" }, expect.anything())
  })

  it("explains failures to use or delete a video", async () => {
    vi.spyOn(replaceLessonVideoMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    vi.spyOn(deleteVideoMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.FORBIDDEN.code))
    const { user } = await renderLessonVideo()

    const picker = await openPicker(user)
    await user.click(picker.getByRole("button", { name: "Use Spare take" }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
    await user.click(picker.getByRole("button", { name: "Delete Spare take" }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: copy.picker.confirmDelete }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.FORBIDDEN)
    })
  })

  it("shows placeholders while the list loads, and says when there is no video yet", async () => {
    const { promise, resolve } = Promise.withResolvers<{ rows: []; total: number }>()
    const { queryClient, user } = await renderLessonVideo()
    const videos = getVideosPageQuery({ pageSize: VIDEO.LIBRARY_PAGE_SIZE })
    queryClient.removeQueries({ queryKey: videos.queryKey })
    void queryClient.query({ ...videos, queryFn: () => promise })

    const picker = await openPicker(user)

    expect(screen.getByRole("dialog").querySelector("[aria-busy=true]")).toBeInTheDocument()
    expect(picker.queryByRole("searchbox")).toBeNull()

    resolve({ rows: [], total: 0 })

    await expect(picker.findByText(copy.picker.empty)).resolves.toBeVisible()
  })
})
