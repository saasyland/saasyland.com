import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import type { createLessonMutation } from "~/src/modules/lesson/use-cases/create-lesson"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"

import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"

import { Button } from "~/src/presentation/components/shadcn/button"
import { DialogTrigger } from "~/src/presentation/components/shadcn/dialog"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { LessonDialog } from "~/src/presentation/components/custom/admin/courses/lesson-dialog"

import validations from "~/messages/en-US/course.validations.json"
import locales from "~/messages/en-US/locales.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import adminLabels from "~/messages/en-US/pages.admin.json"

const mocks = vi.hoisted(() => ({
  createLesson: vi.fn<NonNullable<typeof createLessonMutation.mutationFn>>(),
  uploadLessonVideo: vi.fn<(options: { file: File; lessonId: Lesson["select"]["id"] }) => Promise<void>>(),
}))

vi.mock(import("~/src/modules/lesson/use-cases/create-lesson"), () => ({
  createLessonMutation: { mutationFn: mocks.createLesson, mutationKey: LESSON.MUTATION_KEYS.CREATE },
}))
vi.mock(import("~/src/modules/video-upload/video-upload.transfer"), async (importOriginal) => ({
  ...(await importOriginal()),
  uploadLessonVideo: mocks.uploadLessonVideo,
}))

const CHAPTER_ID = "chapter-two"

const renderDialog = async () => {
  const queryClient = adminQueryClient()
  vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  const { unmount } = renderAdmin({
    queryClient,
    ui: (
      <DialogTrigger>
        <Button>{labels.curriculum.addLesson}</Button>
        <LessonDialog chapterId={CHAPTER_ID} />
      </DialogTrigger>
    ),
  })
  const user = userEvent.setup({ delay: null })
  await user.click(screen.getByRole("button", { name: labels.curriculum.addLesson }))
  const dialog = await screen.findByRole("dialog")

  return { dialog, unmount, user }
}

const chooseOption = async ({
  label,
  option,
  user,
}: {
  readonly label: string
  readonly option: string
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  await user.click(screen.getByRole("button", { name: new RegExp(label, "u") }))
  await user.click(await screen.findByRole("option", { name: option }))
}

const fileInput = (dialog: HTMLElement): HTMLInputElement => {
  const input = present(dialog.querySelector<HTMLInputElement>("input[type=file]"))

  return input
}

const fillPolishSummary = async ({
  text,
  user,
}: {
  readonly text: string
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  await user.click(screen.getByRole("button", { name: adminLabels.components.formLanguages.panel.open }))
  const panel = await screen.findByRole("dialog", { name: adminLabels.components.formLanguages.panel.title })
  await user.click(within(panel).getByRole("tab", { name: new RegExp(`^${labels.lesson.summary}`, "u") }))
  await user.click(within(panel).getByLabelText(locales[I18N.SUPPORTED_LOCALE.PL_PL]))
  await user.paste(text)
  await user.click(within(panel).getByRole("button", { name: adminLabels.components.formLanguages.panel.done }))
}

beforeEach(() => {
  mocks.createLesson.mockResolvedValue({ id: "lesson-new" })
  mocks.uploadLessonVideo.mockResolvedValue()
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("lesson dialog", () => {
  it("adds a video lesson and starts uploading the recording dropped in the dialog", async () => {
    const { dialog, user } = await renderDialog()
    const recording = new File(["take"], "checkout.mp4", { type: "video/mp4" })

    await fill({ field: within(dialog).getByLabelText(labels.lesson.title), text: "Checkout", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.summary), text: "Paying.", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.slug), text: "checkout", user })
    await chooseOption({ label: labels.lesson.access, option: labels.lesson.accessLevels.account, user })
    await user.upload(fileInput(dialog), recording)

    expect(within(dialog).getByText("checkout.mp4 · 0 kB")).toBeVisible()

    await fillPolishSummary({ text: "Płacenie.", user })
    await user.click(within(dialog).getByRole("button", { name: labels.lesson.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.lesson.savedUploading, { id: LESSON.SAVED_TOAST_ID })
    })

    expect(mocks.createLesson).toHaveBeenCalledWith(
      {
        access: LESSON.ACCESS.ACCOUNT,
        chapterId: CHAPTER_ID,
        format: LESSON.FORMAT.VIDEO,
        slug: "checkout",
        status: LESSON.STATUS.DRAFT,
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Paying.", [I18N.SUPPORTED_LOCALE.PL_PL]: "Płacenie." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Checkout" },
      },
      expect.anything(),
    )
    expect(mocks.uploadLessonVideo).toHaveBeenCalledWith(expect.objectContaining({ file: recording, lessonId: "lesson-new" }))
  })

  it("adds a text lesson without uploading the recording it no longer needs", async () => {
    const { dialog, user } = await renderDialog()

    await fill({ field: within(dialog).getByLabelText(labels.lesson.title), text: "Glossary", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.summary), text: "Words.", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.slug), text: "words", user })
    await user.upload(fileInput(dialog), new File(["take"], "words.mp4", { type: "video/mp4" }))
    await user.click(
      within(dialog).getByRole("button", {
        name: formattedText({ message: labels.lesson.removeRecording, values: { name: "words.mp4" } }),
      }),
    )

    expect(within(dialog).getByRole("button", { name: labels.lessonEditor.video.drop.choose })).toBeVisible()

    await user.upload(fileInput(dialog), new File(["take"], "words.mp4", { type: "video/mp4" }))
    await chooseOption({ label: labels.lesson.format, option: labels.lesson.formats.text, user })

    expect(within(dialog).queryByText(labels.lesson.recording)).toBeNull()

    await user.click(within(dialog).getByRole("button", { name: labels.lesson.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.lesson.saved, { id: LESSON.SAVED_TOAST_ID })
    })

    expect(mocks.createLesson).toHaveBeenCalledWith(expect.objectContaining({ format: LESSON.FORMAT.TEXT }), expect.anything())
    expect(mocks.uploadLessonVideo).not.toHaveBeenCalled()
  })

  it("uploads the recording chosen after another one was removed, and checks it like the first", async () => {
    const { dialog, user } = await renderDialog()
    const types = new Intl.ListFormat(I18N.DEFAULT_LOCALE, { type: "disjunction" }).format(VIDEO_UPLOAD.FORMAT_NAMES)
    const second = new File(["take two"], "second.mp4", { type: "video/mp4" })

    await fill({ field: within(dialog).getByLabelText(labels.lesson.summary), text: "Paying.", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.slug), text: "checkout", user })
    await user.upload(fileInput(dialog), new File(["take one"], "first.mp4", { type: "video/mp4" }))
    await user.click(
      within(dialog).getByRole("button", {
        name: formattedText({ message: labels.lesson.removeRecording, values: { name: "first.mp4" } }),
      }),
    )
    await userEvent
      .setup({ applyAccept: false, delay: null })
      .upload(fileInput(dialog), new File(["notes"], "notes.txt", { type: "text/plain" }))

    expect(within(dialog).getByText(matchableText({ message: validations.videoTypeUnsupported, values: { types } }))).toBeVisible()

    await user.upload(fileInput(dialog), second)

    expect(within(dialog).getByText(/^second\.mp4/u)).toBeVisible()

    await user.click(within(dialog).getByRole("button", { name: labels.lesson.save }))

    await expect(within(dialog).findByText(validations.defaultLocaleRequired)).resolves.toBeVisible()
    expect(mocks.createLesson).not.toHaveBeenCalled()

    await fill({ field: within(dialog).getByLabelText(labels.lesson.title), text: "Checkout", user })
    await user.click(within(dialog).getByRole("button", { name: labels.lesson.save }))
    await waitFor(() => {
      expect(mocks.uploadLessonVideo).toHaveBeenCalledWith(expect.objectContaining({ file: second, lessonId: "lesson-new" }))
    })

    expect(mocks.uploadLessonVideo).toHaveBeenCalledOnce()
  })
})

describe("the lesson dialog after a save", () => {
  it("uploads the recording of a lesson that is still saving when the page closes", async () => {
    const saving = Promise.withResolvers<{ id: string }>()
    mocks.createLesson.mockReturnValueOnce(saving.promise)
    const { dialog, unmount, user } = await renderDialog()
    const recording = new File(["take"], "checkout.mp4", { type: "video/mp4" })

    await fill({ field: within(dialog).getByLabelText(labels.lesson.title), text: "Checkout", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.summary), text: "Paying.", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.slug), text: "checkout", user })
    await user.upload(fileInput(dialog), recording)
    await user.click(within(dialog).getByRole("button", { name: labels.lesson.save }))
    await waitFor(() => {
      expect(mocks.createLesson).toHaveBeenCalledOnce()
    })
    unmount()
    saving.resolve({ id: "lesson-new" })

    await waitFor(() => {
      expect(mocks.uploadLessonVideo).toHaveBeenCalledWith(expect.objectContaining({ file: recording, lessonId: "lesson-new" }))
    })
  })

  it("opens on an empty form for the next lesson once one is saved, and keeps a closed draft with its recording", async () => {
    const { dialog, user } = await renderDialog()

    await fill({ field: within(dialog).getByLabelText(labels.lesson.title), text: "Checkout", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.summary), text: "Paying.", user })
    await fill({ field: within(dialog).getByLabelText(labels.lesson.slug), text: "checkout", user })
    await user.upload(fileInput(dialog), new File(["take"], "checkout.mp4", { type: "video/mp4" }))
    await user.click(within(dialog).getByRole("button", { name: labels.lesson.save }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    await user.click(screen.getByRole("button", { name: labels.curriculum.addLesson }))
    const next = await screen.findByRole("dialog")

    expect(within(next).getByLabelText(labels.lesson.title)).toHaveValue("")
    expect(within(next).getByLabelText(labels.lesson.slug)).toHaveValue("")
    expect(within(next).getByRole("button", { name: labels.lessonEditor.video.drop.choose })).toBeVisible()

    await fill({ field: within(next).getByLabelText(labels.lesson.title), text: "Refunds", user })
    await user.upload(fileInput(next), new File(["take"], "refunds.mp4", { type: "video/mp4" }))
    await user.keyboard("{Escape}")
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    await user.click(screen.getByRole("button", { name: labels.curriculum.addLesson }))
    const draft = await screen.findByRole("dialog")

    expect(within(draft).getByLabelText(labels.lesson.title)).toHaveValue("Refunds")
    expect(within(draft).getByText("refunds.mp4 · 0 kB")).toBeVisible()
  })
})
