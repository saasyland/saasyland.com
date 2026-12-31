import { screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { formattedText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { COURSE } from "~/src/modules/course/course.constants"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { updateLessonMutation } from "~/src/modules/lesson/use-cases/update-lesson"
import type { Video } from "~/src/modules/video/video.types"

import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"

import { chooseLanguage } from "~/src/presentation/components/custom/admin/__test__/fixtures/form-languages"
import {
  COURSE_PATH,
  EDITED_COURSE,
  EDITED_LESSON,
  EDITOR,
  LESSON_PATH,
  LINK,
  PLAYBACK,
  RECORDING,
  editorWithLesson,
} from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-editor"
import { fillPolishInPanel, renderAdminCourses } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-pages"

import validations from "~/messages/en-US/course.validations.json"
import errors from "~/messages/en-US/errors.json"
import notFoundLabels from "~/messages/en-US/errors.not-found.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/presentation/components/custom/courses/recording-player"), () => ({
  RecordingPlayer: ({ playback }: { readonly playback: Video["playback"] }) => <div data-src={playback.src} data-testid="video-player" />,
}))

const cardOf = (title: string) =>
  within(present(screen.getByRole("heading", { level: 2, name: title }).closest<HTMLElement>("[data-slot=card]")))

const numbered = ({ message, number }: { readonly message: string; readonly number: number }): string =>
  formattedText({ message, values: { number } })

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(updateLessonMutation, "mutationFn").mockResolvedValue({ id: EDITED_LESSON.id })
})

describe("lesson editor", () => {
  it("shows the lesson, its video and its materials, and links to the public lesson", async () => {
    await renderAdminCourses({ path: LESSON_PATH })

    expect(screen.getByRole("heading", { level: 1, name: "Boundaries" })).toBeVisible()
    expect(screen.getByRole("link", { name: "The walkthrough" })).toHaveAttribute("href", COURSE_PATH)
    expect(screen.getByRole("link", { name: labels.lessonEditor.view })).toHaveAttribute(
      "href",
      `${ROUTES.COURSES.INDEX}/${EDITED_COURSE.slug}/${EDITED_LESSON.slug}`,
    )
    expect(screen.getByLabelText(labels.lesson.title)).toHaveValue("Boundaries")
    expect(screen.getByLabelText(labels.lessonEditor.description)).toHaveValue("Read the code.")
    expect(screen.getByLabelText("Time of moment 1")).toHaveValue("1:15")

    const videoCard = cardOf(labels.lessonEditor.video.title)

    expect(videoCard.getByText(RECORDING.title, { selector: "p" })).toBeVisible()
    expect(videoCard.getByText(labels.lessonEditor.video.ready)).toBeVisible()
    await expect(videoCard.findByTestId("video-player")).resolves.toHaveAttribute("data-src", PLAYBACK.src)

    const materials = cardOf(labels.materials.title)

    expect(materials.getByText("Slides")).toBeVisible()
    expect(materials.getByText("slides.pdf · 2.5 MB")).toBeVisible()
    expect(materials.getByText(LINK.url)).toBeVisible()
  })

  it.each([
    ["a draft course", { ...EDITOR, course: { ...EDITED_COURSE, status: COURSE.STATUS.DRAFT } }],
    ["a draft lesson", editorWithLesson({ status: LESSON.STATUS.DRAFT })],
  ])("has no link to the public lesson for %s", async (_, editor) => {
    await renderAdminCourses({ editor, path: LESSON_PATH })

    expect(screen.getByRole("heading", { level: 1, name: "Boundaries" })).toBeVisible()
    expect(screen.queryByRole("link", { name: labels.lessonEditor.view })).toBeNull()
  })

  it("shows the not-found page once the lesson is no longer in the course", async () => {
    const { queryClient } = await renderAdminCourses({ path: LESSON_PATH })

    queryClient.setQueryData(courseEditorQuery({ courseId: EDITED_COURSE.id }).queryKey, editorWithLesson({ id: "another-lesson" }))

    await expect(screen.findByRole("heading", { level: 1, name: notFoundLabels.title })).resolves.toBeVisible()
    expect(screen.queryByRole("heading", { level: 1, name: "Boundaries" })).toBeNull()
  })

  it("saves the text, a previewed description and the key moments in every language", async () => {
    const { invalidateQueries, user } = await renderAdminCourses({ path: LESSON_PATH })

    await user.clear(screen.getByLabelText(labels.lessonEditor.description))
    await fill({ field: screen.getByLabelText(labels.lessonEditor.description), text: "Run `bun run dev`.\n\nThen open the site.", user })
    const preview = within(screen.getByRole("region", { name: labels.lessonEditor.descriptionPreview }))

    expect(preview.getByText("bun run dev", { selector: "code" })).toBeVisible()
    expect(preview.getByText("Then open the site.")).toBeVisible()

    await user.click(screen.getByRole("button", { name: labels.lessonEditor.keyMoments.add }))
    await fill({ field: screen.getByLabelText("Time of moment 2"), text: "12", user })
    await user.click(screen.getByRole("button", { name: labels.lesson.save }))

    await expect(screen.findByText(matchedText(validations.timeInvalid))).resolves.toBeVisible()
    expect(updateLessonMutation.mutationFn).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText("Time of moment 2"))
    await fill({ field: screen.getByLabelText("Time of moment 2"), text: "0:30", user })
    await fill({ field: screen.getByLabelText("Label of moment 2"), text: "Clone", user })
    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, user })
    await fill({ field: screen.getByLabelText("Label of moment 1"), text: "Instalacja", user })
    await user.click(screen.getByRole("button", { name: labels.lesson.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.lessonEditor.saved, { id: LESSON.SAVED_TOAST_ID })
    })

    expect(updateLessonMutation.mutationFn).toHaveBeenCalledWith(
      {
        access: LESSON.ACCESS.PREVIEW,
        description: { [I18N.SUPPORTED_LOCALE.EN_US]: "Run `bun run dev`.\n\nThen open the site." },
        keyMoments: [
          { at: "1:15", label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Install", [I18N.SUPPORTED_LOCALE.PL_PL]: "Instalacja" } },
          { at: "0:30", label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Clone" } },
        ],
        lessonId: EDITED_LESSON.id,
        slug: "boundaries",
        status: LESSON.STATUS.PUBLISHED,
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Start here." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Boundaries" },
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })
  })

  it("fills the title and the description of another language in the all-languages panel", async () => {
    const { user } = await renderAdminCourses({ path: LESSON_PATH })

    await fillPolishInPanel({
      entries: [
        [labels.lesson.title, "Granice"],
        [labels.lessonEditor.description, "Opis."],
      ],
      user,
    })
    await user.click(screen.getByRole("button", { name: labels.lesson.save }))

    await waitFor(() => {
      expect(updateLessonMutation.mutationFn).toHaveBeenCalledWith(
        expect.objectContaining({
          description: { [I18N.SUPPORTED_LOCALE.EN_US]: "Read the code.", [I18N.SUPPORTED_LOCALE.PL_PL]: "Opis." },
          title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Boundaries", [I18N.SUPPORTED_LOCALE.PL_PL]: "Granice" },
        }),
        expect.anything(),
      )
    })
  })

  it("starts an empty description in a language that has none", async () => {
    const { user } = await renderAdminCourses({ path: LESSON_PATH })

    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, user })

    expect(screen.getByLabelText(labels.lessonEditor.description)).toHaveValue("")
    expect(screen.queryByRole("region", { name: labels.lessonEditor.descriptionPreview })).toBeNull()
  })

  it("refuses a slug another lesson of the course uses on the slug field", async () => {
    vi.spyOn(updateLessonMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.CONFLICT.code))
    const { user } = await renderAdminCourses({ path: LESSON_PATH })

    await user.click(screen.getByRole("button", { name: labels.lesson.save }))

    await expect(screen.findByText(validations.lessonSlugTaken)).resolves.toBeVisible()
    expect(screen.getByLabelText(labels.lesson.slug)).toHaveAttribute("aria-invalid", "true")
    expect(toast.error).not.toHaveBeenCalled()
  })
})

describe("key moment list", () => {
  it("removes a key moment and explains a failed save", async () => {
    vi.spyOn(updateLessonMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    const { user } = await renderAdminCourses({ path: LESSON_PATH })

    await user.click(screen.getByRole("button", { name: "Remove moment 1" }))

    expect(screen.getByText(labels.lessonEditor.keyMoments.empty)).toBeVisible()

    await user.click(screen.getByRole("button", { name: labels.lesson.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })

    expect(updateLessonMutation.mutationFn).toHaveBeenCalledWith(expect.objectContaining({ keyMoments: [] }), expect.anything())
  })

  it("keeps each key moment's values when one is removed, and moves focus to the next moment, the previous one, then the add button", async () => {
    const { user } = await renderAdminCourses({ path: LESSON_PATH })
    const moments = labels.lessonEditor.keyMoments

    await user.click(screen.getByRole("button", { name: moments.add }))
    await fill({ field: screen.getByLabelText(numbered({ message: moments.at, number: 2 })), text: "2:00", user })
    await fill({ field: screen.getByLabelText(numbered({ message: moments.title, number: 2 })), text: "Deploy", user })
    await user.click(screen.getByRole("button", { name: moments.add }))

    await user.click(screen.getByRole("button", { name: numbered({ message: moments.remove, number: 1 }) }))

    expect(screen.getByLabelText(numbered({ message: moments.at, number: 1 }))).toHaveValue("2:00")
    expect(screen.getByLabelText(numbered({ message: moments.title, number: 1 }))).toHaveValue("Deploy")
    expect(screen.getByLabelText(numbered({ message: moments.at, number: 1 }))).toHaveFocus()

    await user.click(screen.getByRole("button", { name: numbered({ message: moments.remove, number: 2 }) }))

    expect(screen.getByLabelText(numbered({ message: moments.at, number: 1 }))).toHaveFocus()

    await user.click(screen.getByRole("button", { name: numbered({ message: moments.remove, number: 1 }) }))

    expect(screen.getByRole("button", { name: moments.add })).toHaveFocus()
  })
})
