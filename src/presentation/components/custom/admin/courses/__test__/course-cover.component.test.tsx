import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { COURSE } from "~/src/modules/course/course.constants"
import { coverEntries } from "~/src/modules/course/course.cover"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { removeCourseCoverMutation } from "~/src/modules/course/use-cases/remove-course-cover"
import { uploadCourseCoverMutation } from "~/src/modules/course/use-cases/upload-course-cover"

import { present } from "~/src/lib/testing/lib/present"
import { stubImageEncoding } from "~/src/lib/testing/mocks/canvas"
import { renderPage } from "~/src/lib/testing/render/page"

import {
  COURSE_EDITOR_EVENT,
  PUBLISHED_COURSE,
  holdCourseEditorChange,
} from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/courses"

import validations from "~/messages/en-US/course.validations.json"
import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import { ROUTES } from "~/src/routes"

const COVER = `covers/${PUBLISHED_COURSE.id}/0195a2b4-6c8d-7e9f-8a0b-00000000c0e1.webp`

const renderCard = async (course = PUBLISHED_COURSE) => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: `${ROUTES.ADMIN.COURSES.INDEX}/${PUBLISHED_COURSE.id}`,

    seed: (queryClient) => {
      queryClient.setQueryData(courseEditorQuery({ courseId: PUBLISHED_COURSE.id }).queryKey, { chapters: [], course })
    },
  })
  const invalidateQueries = vi.spyOn(page.queryClient, "invalidateQueries").mockResolvedValue()

  return { ...page, invalidateQueries }
}

const fileInput = (): HTMLInputElement => present(document.querySelector<HTMLInputElement>("input[type=file]"))

const PHOTO = new File([new Uint8Array(2500)], "cover.png", { type: "image/png" })

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  stubImageEncoding()
  vi.spyOn(uploadCourseCoverMutation, "mutationFn").mockResolvedValue({ cover: COVER })
  vi.spyOn(removeCourseCoverMutation, "mutationFn").mockResolvedValue({ id: PUBLISHED_COURSE.id })
})

describe("course cover card", () => {
  it("shows the fallback of a course without a cover and offers only an upload", async () => {
    const { container } = await renderCard()

    expect(screen.getByRole("heading", { level: 2, name: labels.cover.title })).toBeVisible()
    expect(container.querySelector("[data-slot=course-cover]")).toHaveAttribute("aria-hidden", "true")
    expect(screen.getByText(/^AVIF, JPEG, PNG, or WEBP, up to 10 MB\. It is cropped to 16:9 and saved at 1600 × 900 pixels/u)).toBeVisible()
    expect(screen.getByRole("button", { name: labels.cover.upload })).toBeVisible()
    expect(screen.queryByRole("button", { name: labels.cover.remove })).toBeNull()
  })

  it("encodes the chosen image at every size and uploads it, after checking that one is chosen", async () => {
    const { invalidateQueries, user } = await renderCard()

    await user.click(screen.getByRole("button", { name: labels.cover.upload }))

    await expect(screen.findByText(validations.fileRequired)).resolves.toBeVisible()

    await user.upload(fileInput(), PHOTO)

    expect(screen.getByText("cover.png · 2.5 kB")).toBeVisible()

    await user.click(screen.getByRole("button", { name: labels.cover.upload }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.cover.uploaded)
    })

    expect(createImageBitmap).toHaveBeenCalledWith(PHOTO)

    const [upload] = vi.mocked(present(uploadCourseCoverMutation.mutationFn)).mock.calls
    const [form] = present(upload)

    const entries = coverEntries(form)

    expect(entries.courseId).toBe(PUBLISHED_COURSE.id)

    const variants = entries.variants.map(({ image, width }) => {
      assert(image instanceof File)

      return [width, image.type]
    })

    expect(variants).toStrictEqual([
      [480, COURSE.COVER.STORED_TYPES.webp],
      [640, COURSE.COVER.STORED_TYPES.webp],
      [960, COURSE.COVER.STORED_TYPES.webp],
      [1600, COURSE.COVER.STORED_TYPES.webp],
    ])
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })

    await waitFor(() => {
      expect(screen.queryByText("cover.png · 2.5 kB")).toBeNull()
    })
  })

  it.each([
    { file: new File(["gif"], "cover.gif", { type: "image/gif" }), message: validations.coverTypeUnsupported },
    {
      file: new File([new Uint8Array(COURSE.LIMITS.coverMaxMegabytes * FILE_SIZE.BYTES_PER_MEGABYTE + 1)], "huge.png", {
        type: "image/png",
      }),
      message: matchableText({ message: validations.coverTooLarge, values: { coverMaxMegabytes: 10 } }),
    },
  ])("refuses $file.name before encoding it", async ({ file, message }) => {
    await renderCard()
    const user = userEvent.setup({ applyAccept: false, delay: null })

    await user.upload(fileInput(), file)
    await user.click(screen.getByRole("button", { name: labels.cover.upload }))

    await expect(screen.findByText(message)).resolves.toBeVisible()
    expect(createImageBitmap).not.toHaveBeenCalled()
  })

  it("says so when the browser cannot read the image, and uploads nothing", async () => {
    stubImageEncoding({ decodes: false })
    const { user } = await renderCard()

    await user.upload(fileInput(), PHOTO)
    await user.click(screen.getByRole("button", { name: labels.cover.upload }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(labels.cover.unreadable)
    })

    expect(uploadCourseCoverMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("explains an upload that failed and keeps the chosen image", async () => {
    vi.spyOn(uploadCourseCoverMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.TOO_MANY_REQUESTS))
    const { user } = await renderCard()

    await user.upload(fileInput(), PHOTO)
    await user.click(screen.getByRole("button", { name: labels.cover.upload }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.TOO_MANY_REQUESTS)
    })

    expect(screen.getByText("cover.png · 2.5 kB")).toBeVisible()
  })
})

describe("course cover card with a stored cover", () => {
  it("shows the stored cover, replaces it and removes it", async () => {
    const { invalidateQueries, user } = await renderCard({ ...PUBLISHED_COURSE, cover: COVER })

    expect(screen.getByRole("img", { name: "The walkthrough" })).toHaveAttribute("src", `/media/${COVER}`)
    expect(screen.getByRole("button", { name: labels.cover.replace })).toBeVisible()

    await user.click(screen.getByRole("button", { name: labels.cover.remove }))

    expect(screen.getByRole("alertdialog")).toHaveTextContent(labels.cover.removeDialog.description)

    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: labels.cover.removeDialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.cover.removed)
    })

    expect(removeCourseCoverMutation.mutationFn).toHaveBeenCalledWith({ courseId: PUBLISHED_COURSE.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })
  })

  it("removes the cover only after a curriculum change saving ahead of it, and refetches the course once, after both", async () => {
    const { queryClient, user } = await renderCard({ ...PUBLISHED_COURSE, cover: COVER })
    const { events, release } = holdCourseEditorChange(queryClient)
    vi.spyOn(removeCourseCoverMutation, "mutationFn").mockImplementation(() => {
      events.push(COURSE_EDITOR_EVENT.WRITTEN)

      return Promise.resolve({ id: PUBLISHED_COURSE.id })
    })

    await user.click(screen.getByRole("button", { name: labels.cover.remove }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: labels.cover.removeDialog.confirm }))
    await waitFor(() => {
      expect(queryClient.isMutating({ mutationKey: COURSE.MUTATION_KEYS.REMOVE_COVER })).toBe(1)
    })
    await act(release)
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(events).toStrictEqual([COURSE_EDITOR_EVENT.CHANGE_SAVED, COURSE_EDITOR_EVENT.WRITTEN, COURSE_EDITOR_EVENT.REFETCHED])
    expect(toast.success).toHaveBeenCalledWith(labels.cover.removed)
  })

  it("explains a removal that failed", async () => {
    vi.spyOn(removeCourseCoverMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderCard({ ...PUBLISHED_COURSE, cover: COVER })

    await user.click(screen.getByRole("button", { name: labels.cover.remove }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: labels.cover.removeDialog.cancel }))

    expect(removeCourseCoverMutation.mutationFn).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: labels.cover.remove }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: labels.cover.removeDialog.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})

describe("course cover upload", () => {
  it("keeps the upload pending from the press while the image is encoded and sent, until the cover is stored", async () => {
    const decoding = Promise.withResolvers<void>()
    const sending = Promise.withResolvers<{ cover: string }>()
    stubImageEncoding({ decoding: decoding.promise })
    vi.spyOn(uploadCourseCoverMutation, "mutationFn").mockReturnValue(sending.promise)
    const { user } = await renderCard()
    const upload = screen.getByRole("button", { name: labels.cover.upload })

    await user.upload(fileInput(), PHOTO)
    await user.click(upload)
    await waitFor(() => {
      expect(upload).toHaveAttribute("data-pending", "true")
    })

    expect(uploadCourseCoverMutation.mutationFn).not.toHaveBeenCalled()

    decoding.resolve()
    await waitFor(() => {
      expect(uploadCourseCoverMutation.mutationFn).toHaveBeenCalledOnce()
    })

    expect(upload).toHaveAttribute("data-pending", "true")

    sending.resolve({ cover: COVER })
    await waitFor(() => {
      expect(upload).not.toHaveAttribute("data-pending")
    })

    expect(toast.success).toHaveBeenCalledWith(labels.cover.uploaded)
  })
})
