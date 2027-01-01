import { act, screen, waitFor } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { COURSE } from "~/src/modules/course/course.constants"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { updateCourseMutation } from "~/src/modules/course/use-cases/update-course"

import { fill } from "~/src/lib/testing/lib/fill"

import { COURSE_PATH, EDITED_COURSE, EDITOR } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-editor"
import { chooseOption, renderAdminCourses } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-pages"
import { COURSE_EDITOR_EVENT, holdCourseEditorChange } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/courses"

import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import { ROUTES } from "~/src/routes"

const REFRESHED_AT = new Date("2026-11-02T12:00:00Z")

const typeTitle = async ({ title, user }: { readonly title: string; readonly user: ReturnType<typeof userEvent.setup> }): Promise<void> => {
  await user.clear(screen.getByLabelText(labels.form.courseTitle))
  await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: title, user })
}

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(updateCourseMutation, "mutationFn").mockResolvedValue(EDITED_COURSE)
})

describe("admin course editor", () => {
  it("shows the course details with a link to its public page", async () => {
    await renderAdminCourses({ path: COURSE_PATH })

    expect(screen.getByRole("heading", { level: 1, name: "The walkthrough" })).toBeVisible()
    expect(screen.getByRole("link", { name: labels.editor.view })).toHaveAttribute("href", `${ROUTES.COURSES.INDEX}/${EDITED_COURSE.slug}`)
    expect(screen.getByLabelText(labels.form.courseTitle)).toHaveValue("The walkthrough")
    expect(screen.getByLabelText(labels.form.slug)).toHaveValue(EDITED_COURSE.slug)
  })

  it("saves the course details", async () => {
    const { invalidateQueries, user } = await renderAdminCourses({ path: COURSE_PATH })

    await chooseOption({ label: labels.form.status, option: labels.form.statuses.draft, user })
    await user.click(screen.getByRole("button", { name: labels.form.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.form.saved)
    })

    expect(updateCourseMutation.mutationFn).toHaveBeenCalledWith(
      {
        courseId: EDITED_COURSE.id,
        icon: EDITED_COURSE.icon,
        kind: EDITED_COURSE.kind,
        level: EDITED_COURSE.level,
        outcomes: EDITED_COURSE.outcomes,
        prerequisites: EDITED_COURSE.prerequisites,
        slug: EDITED_COURSE.slug,
        status: COURSE.STATUS.DRAFT,
        summary: EDITED_COURSE.summary,
        title: EDITED_COURSE.title,
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })
  })

  it("links to the public page only once the course is published", async () => {
    await renderAdminCourses({
      editor: { ...EDITOR, course: { ...EDITED_COURSE, status: COURSE.STATUS.DRAFT } },
      path: COURSE_PATH,
    })

    expect(screen.getByRole("heading", { level: 1, name: "The walkthrough" })).toBeVisible()
    expect(screen.queryByRole("link", { name: labels.editor.view })).toBeNull()
  })

  it("explains a failed save", async () => {
    vi.spyOn(updateCourseMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    const { user } = await renderAdminCourses({ path: COURSE_PATH })

    await user.click(screen.getByRole("button", { name: labels.form.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})

describe("admin course details while the course changes", () => {
  it("keeps what an admin is typing when a curriculum change refreshes the course", async () => {
    const { queryClient, user } = await renderAdminCourses({ path: COURSE_PATH })

    await typeTitle({ title: "Typed title", user })
    queryClient.setQueryData(courseEditorQuery({ courseId: EDITED_COURSE.id }).queryKey, {
      chapters: [
        ...EDITOR.chapters,
        { id: "chapter-three", lessons: [], position: 3, summary: {}, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Checkout" } },
      ],
      course: { ...EDITED_COURSE, updatedAt: REFRESHED_AT },
    })

    await expect(screen.findByRole("heading", { level: 3, name: "Checkout" })).resolves.toBeVisible()
    expect(screen.getByLabelText(labels.form.courseTitle)).toHaveValue("Typed title")
  })

  it("shows the details as the server saved them and follows the refreshed course once saved", async () => {
    const saved = { ...EDITED_COURSE, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Typed title" }, updatedAt: REFRESHED_AT }
    const { promise, resolve } = Promise.withResolvers<typeof saved>()
    vi.spyOn(updateCourseMutation, "mutationFn").mockReturnValue(promise)
    const { queryClient, user } = await renderAdminCourses({ path: COURSE_PATH })

    await typeTitle({ title: "  Typed title  ", user })
    const save = screen.getByRole("button", { name: labels.form.save })
    await user.click(save)
    await waitFor(() => {
      expect(save).toHaveAttribute("data-pending", "true")
    })
    await act(async () => {
      resolve(saved)
      await promise
    })

    await waitFor(() => {
      expect(save).not.toHaveAttribute("data-pending")
    })

    expect(screen.getByLabelText(labels.form.courseTitle)).toHaveValue("Typed title")

    queryClient.setQueryData(courseEditorQuery({ courseId: EDITED_COURSE.id }).queryKey, {
      ...EDITOR,
      course: { ...saved, summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Refreshed summary." } },
    })

    await waitFor(() => {
      expect(screen.getByLabelText(labels.form.summary)).toHaveValue("Refreshed summary.")
    })

    expect(screen.getByLabelText(labels.form.courseTitle)).toHaveValue("Typed title")
  })

  it("saves the details only after a curriculum change saving ahead of them, and refetches the course once, after both", async () => {
    const { queryClient, user } = await renderAdminCourses({ path: COURSE_PATH })
    const { events, release } = holdCourseEditorChange(queryClient)
    vi.spyOn(updateCourseMutation, "mutationFn").mockImplementation(() => {
      events.push(COURSE_EDITOR_EVENT.WRITTEN)

      return Promise.resolve({ ...EDITED_COURSE, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Typed title" }, updatedAt: REFRESHED_AT })
    })

    await typeTitle({ title: "Typed title", user })
    await user.click(screen.getByRole("button", { name: labels.form.save }))
    await waitFor(() => {
      expect(queryClient.isMutating({ mutationKey: COURSE.MUTATION_KEYS.UPDATE })).toBe(1)
    })
    await act(release)
    await waitFor(() => {
      expect(queryClient.isMutating()).toBe(0)
    })

    expect(events).toStrictEqual([COURSE_EDITOR_EVENT.CHANGE_SAVED, COURSE_EDITOR_EVENT.WRITTEN, COURSE_EDITOR_EVENT.REFETCHED])
  })
})
