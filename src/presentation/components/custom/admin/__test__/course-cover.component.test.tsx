import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { stubImageEncoding } from "~/src/platform/testing/mocks/canvas"

import { matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { COURSE_MUTATION_KEYS, COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { COURSE_COVER_MAX_BYTES, COURSE_COVER_STORED_TYPES, coverEntries } from "~/src/modules/course/course.cover"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import type { removeCourseCoverMutation } from "~/src/modules/course/use-cases/remove-course-cover"
import type { uploadCourseCoverMutation } from "~/src/modules/course/use-cases/upload-course-cover"

import { COURSE, COURSE_EDITOR_EVENT, holdCourseEditorChange } from "~/src/presentation/components/custom/admin/__test__/courses.fixtures"
import { adminQueryClient, renderAdminRoute } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { CourseCoverCard } from "~/src/presentation/components/custom/admin/courses/course-cover-card"

import validations from "~/messages/en-US/course.validations.json"
import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"

const mocks = vi.hoisted(() => ({
  remove: vi.fn<NonNullable<typeof removeCourseCoverMutation.mutationFn>>(),
  upload: vi.fn<NonNullable<typeof uploadCourseCoverMutation.mutationFn>>(),
}))

vi.mock(import("~/src/modules/course/use-cases/upload-course-cover"), () => ({
  uploadCourseCoverMutation: { mutationFn: mocks.upload, mutationKey: COURSE_MUTATION_KEYS.UPLOAD_COVER },
}))
vi.mock(import("~/src/modules/course/use-cases/remove-course-cover"), () => ({
  removeCourseCoverMutation: { mutationFn: mocks.remove, mutationKey: COURSE_MUTATION_KEYS.REMOVE_COVER },
}))

const { cover: messages } = labels
const COVER = `covers/${COURSE.id}/0195a2b4-6c8d-7e9f-8a0b-00000000c0e1.webp`

const renderCard = async (course: Course["select"] = COURSE) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(courseEditorQuery({ courseId: COURSE.id }).queryKey, { chapters: [], course })
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()

  return {
    ...(await renderAdminRoute({
      Page: CourseCoverCard,
      path: "/admin/courses/$courseId",
      queryClient,
      url: `/admin/courses/${COURSE.id}`,
    })),
    invalidateQueries,
    queryClient,
    user: userEvent.setup({ delay: null }),
  }
}

const fileInput = (): HTMLInputElement => {
  const input = present(document.querySelector<HTMLInputElement>("input[type=file]"))

  return input
}

const PHOTO = new File([new Uint8Array(2500)], "cover.png", { type: "image/png" })

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  stubImageEncoding()
  mocks.upload.mockResolvedValue({ cover: COVER })
  mocks.remove.mockResolvedValue({ id: COURSE.id })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("course cover card", () => {
  it("shows the fallback of a course without a cover and offers only an upload", async () => {
    const { container } = await renderCard()

    expect(screen.getByRole("heading", { level: 2, name: messages.title })).toBeVisible()
    expect(container.querySelector("[data-slot=course-cover]")).toHaveAttribute("aria-hidden", "true")
    expect(screen.getByText(/^AVIF, JPEG, PNG, or WEBP, up to 10 MB\. It is cropped to 16:9 and saved at 1600 × 900 pixels/u)).toBeVisible()
    expect(screen.getByRole("button", { name: messages.upload })).toBeVisible()
    expect(screen.queryByRole("button", { name: messages.remove })).toBeNull()
  })

  it("encodes the chosen image at every size and uploads it, after checking that one is chosen", async () => {
    const { invalidateQueries, user } = await renderCard()

    await user.click(screen.getByRole("button", { name: messages.upload }))

    await expect(screen.findByText(validations.fileRequired)).resolves.toBeVisible()

    await user.upload(fileInput(), PHOTO)

    expect(screen.getByText("cover.png · 2.5 kB")).toBeVisible()

    await user.click(screen.getByRole("button", { name: messages.upload }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(messages.uploaded)
    })

    expect(createImageBitmap).toHaveBeenCalledWith(PHOTO)
    expect(mocks.upload).toHaveBeenCalledOnce()

    const [form] = present(mocks.upload.mock.lastCall)
    assert(form instanceof FormData, "The upload sent no form")

    const entries = coverEntries(form)

    expect(entries.courseId).toBe(COURSE.id)

    const variants = entries.variants.map(({ image, width }) => {
      assert(image instanceof File)

      return [width, image.type]
    })

    expect(variants).toStrictEqual([
      [480, COURSE_COVER_STORED_TYPES.webp],
      [960, COURSE_COVER_STORED_TYPES.webp],
      [1600, COURSE_COVER_STORED_TYPES.webp],
    ])
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE_QUERY_KEYS.ALL })

    await waitFor(() => {
      expect(screen.queryByText("cover.png · 2.5 kB")).toBeNull()
    })
  })

  it.each([
    { file: new File(["gif"], "cover.gif", { type: "image/gif" }), message: validations.coverTypeUnsupported },
    {
      file: new File([new Uint8Array(COURSE_COVER_MAX_BYTES + 1)], "huge.png", { type: "image/png" }),
      message: matchableText({ message: validations.coverTooLarge, values: { max: 10 } }),
    },
  ])("refuses $file.name before encoding it", async ({ file, message }) => {
    await renderCard()
    const user = userEvent.setup({ applyAccept: false, delay: null })

    await user.upload(fileInput(), file)
    await user.click(screen.getByRole("button", { name: messages.upload }))

    await expect(screen.findByText(message)).resolves.toBeVisible()
    expect(createImageBitmap).not.toHaveBeenCalled()
  })

  it("says so when the browser cannot read the image, and uploads nothing", async () => {
    stubImageEncoding({ decodes: false })
    const { user } = await renderCard()

    await user.upload(fileInput(), PHOTO)
    await user.click(screen.getByRole("button", { name: messages.upload }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(messages.unreadable)
    })

    expect(mocks.upload).not.toHaveBeenCalled()
  })

  it("explains an upload that failed and keeps the chosen image", async () => {
    mocks.upload.mockRejectedValueOnce(new Error(ERROR_CODES.TOO_MANY_REQUESTS))
    const { user } = await renderCard()

    await user.upload(fileInput(), PHOTO)
    await user.click(screen.getByRole("button", { name: messages.upload }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.TOO_MANY_REQUESTS)
    })

    expect(screen.getByText("cover.png · 2.5 kB")).toBeVisible()
  })
})

describe("course cover card with a stored cover", () => {
  it("shows the stored cover, replaces it and removes it", async () => {
    const { invalidateQueries, user } = await renderCard({ ...COURSE, cover: COVER })

    expect(screen.getByRole("img", { name: "The walkthrough" })).toHaveAttribute("src", `/media/${COVER}`)
    expect(screen.getByRole("button", { name: messages.replace })).toBeVisible()

    await user.click(screen.getByRole("button", { name: messages.remove }))

    expect(screen.getByRole("alertdialog")).toHaveTextContent(messages.removeDialog.description)

    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: messages.removeDialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(messages.removed)
    })

    const [removed] = present(mocks.remove.mock.lastCall)

    expect(mocks.remove).toHaveBeenCalledOnce()
    expect(removed).toStrictEqual({ courseId: COURSE.id })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE_QUERY_KEYS.ALL })
  })

  it("removes the cover only after a curriculum change saving ahead of it, and refetches the course once, after both", async () => {
    const { queryClient, user } = await renderCard({ ...COURSE, cover: COVER })
    const { events, release } = holdCourseEditorChange(queryClient)
    mocks.remove.mockImplementation(() => {
      events.push(COURSE_EDITOR_EVENT.WRITTEN)

      return Promise.resolve({ id: COURSE.id })
    })

    await user.click(screen.getByRole("button", { name: messages.remove }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: messages.removeDialog.confirm }))
    await waitFor(() => {
      expect(queryClient.isMutating({ mutationKey: COURSE_MUTATION_KEYS.REMOVE_COVER })).toBe(1)
    })
    await act(release)
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(events).toStrictEqual([COURSE_EDITOR_EVENT.CHANGE_SAVED, COURSE_EDITOR_EVENT.WRITTEN, COURSE_EDITOR_EVENT.REFETCHED])
    expect(toast.success).toHaveBeenCalledWith(messages.removed)
  })

  it("explains a removal that failed", async () => {
    mocks.remove.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderCard({ ...COURSE, cover: COVER })

    await user.click(screen.getByRole("button", { name: messages.remove }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: messages.removeDialog.cancel }))

    expect(mocks.remove).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: messages.remove }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: messages.removeDialog.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})

describe("course cover upload", () => {
  it("keeps the upload pending from the press while the image is encoded and sent, until the cover is stored", async () => {
    const decoding = Promise.withResolvers()
    const sending = Promise.withResolvers<{ cover: string }>()
    stubImageEncoding({ decoding: decoding.promise })
    mocks.upload.mockReturnValueOnce(sending.promise)
    const { user } = await renderCard()
    const upload = () => screen.getByRole("button", { name: messages.upload })

    await user.upload(fileInput(), PHOTO)
    await user.click(upload())
    await waitFor(() => {
      expect(upload()).toHaveAttribute("data-pending", "true")
    })

    expect(mocks.upload).not.toHaveBeenCalled()

    decoding.resolve(null)
    await waitFor(() => {
      expect(mocks.upload).toHaveBeenCalledOnce()
    })

    expect(upload()).toHaveAttribute("data-pending", "true")

    sending.resolve({ cover: COVER })
    await waitFor(() => {
      expect(upload()).not.toHaveAttribute("data-pending")
    })

    expect(toast.success).toHaveBeenCalledWith(messages.uploaded)
  })
})
