import { screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { formattedText, nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { COURSE } from "~/src/modules/course/course.constants"
import { deleteCoursesMutation } from "~/src/modules/course/use-cases/delete-courses"
import { moveCourseMutation } from "~/src/modules/course/use-cases/move-course"

import { exportedLines } from "~/src/routes/__test__/fixtures/admin-grid"

import { downloadFile } from "~/src/lib/files/download"
import { present } from "~/src/lib/testing/lib/present"

import {
  COURSE_PATH,
  DRAFT_COURSE_ID,
  EDITED_COURSE,
} from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-editor"
import { renderAdminCourses } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-pages"

import gridLabels from "~/messages/en-US/components.custom.data-grid.json"
import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const PUBLIC_PATH = `${ROUTES.COURSES.INDEX}/${EDITED_COURSE.slug}`

const renderCourseList = () => renderAdminCourses({ path: ROUTES.ADMIN.COURSES.INDEX })

const openCourseMenu = async ({
  title,
  user,
}: Pick<Awaited<ReturnType<typeof renderCourseList>>, "user"> & { readonly title: string }): Promise<void> => {
  await user.click(screen.getByRole("button", { name: `Actions for ${title}` }))
  await screen.findByRole("menu")
}

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(deleteCoursesMutation, "mutationFn").mockResolvedValue({ ids: [EDITED_COURSE.id] })
  vi.spyOn(moveCourseMutation, "mutationFn").mockResolvedValue({ courseId: EDITED_COURSE.id })
})

describe("admin course list", () => {
  it("lists every course with its place, type, status and lesson count", async () => {
    await renderCourseList()

    expect(screen.getByRole("heading", { level: 1, name: labels.title })).toBeVisible()

    const row = within(present(screen.getByText("The walkthrough").closest("tr")))

    expect(row.getByText(PUBLIC_PATH)).toBeVisible()
    expect(row.getByText(labels.form.kinds.course)).toBeVisible()
    expect(row.getByText(labels.form.statuses.published)).toBeVisible()
    expect(row.getByText("1")).toBeVisible()
    expect(row.getByText("2")).toBeVisible()
    expect(row.getAllByRole("button")).toHaveLength(2)
    expect(screen.getByRole("link", { name: labels.actions.create })).toHaveAttribute("href", ROUTES.ADMIN.COURSES.CREATE)
  })

  it("opens one menu per course with its editor, its public page once published, and its link", async () => {
    const { user } = await renderCourseList()

    await openCourseMenu({ title: "The walkthrough", user })

    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toStrictEqual([
      labels.actions.edit,
      labels.actions.view,
      labels.actions.copyLink,
      labels.actions.delete,
    ])
    expect(screen.getByRole("menuitem", { name: labels.actions.edit })).toHaveAttribute("href", COURSE_PATH)
    expect(screen.getByRole("menuitem", { name: labels.actions.view })).toHaveAttribute("href", PUBLIC_PATH)
    expect(screen.getByRole("menuitem", { name: labels.actions.view })).toHaveAttribute("target", "_blank")

    await user.keyboard("{Escape}")
    await openCourseMenu({ title: "One-off tutorial", user })

    expect(screen.queryByRole("menuitem", { name: labels.actions.view })).toBeNull()
  })

  it("copies a course's link and says when the browser refuses", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValueOnce().mockRejectedValueOnce(new Error("denied"))
    const { user } = await renderCourseList()
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })

    await openCourseMenu({ title: "The walkthrough", user })
    await user.click(screen.getByRole("menuitem", { name: labels.actions.copyLink }))
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.copied)
    })

    expect(writeText).toHaveBeenCalledWith(new URL(PUBLIC_PATH, globalThis.location.origin).href)

    await openCourseMenu({ title: "The walkthrough", user })
    await user.click(screen.getByRole("menuitem", { name: labels.actions.copyLink }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(labels.actions.copyFailed)
    })
  })

  it("exports the courses with their place, path, type, status, lessons and the moment they changed", async () => {
    vi.mocked(downloadFile).mockReturnValue()
    const { user } = await renderCourseList()

    const { headers } = labels.table
    const { kinds, statuses } = labels.form
    const changedAt = EDITED_COURSE.updatedAt.toISOString()

    await expect(exportedLines(user)).resolves.toStrictEqual([
      [headers.position, headers.course, headers.kind, headers.status, headers.lessons, headers.updated].join(","),
      `1,The walkthrough (${PUBLIC_PATH}),${kinds.course},${statuses.published},2,${changedAt}`,
      `2,One-off tutorial (${ROUTES.COURSES.INDEX}/one-off),${kinds.tutorial},${statuses.draft},0,${changedAt}`,
    ])
  })
})

describe("admin course deletion", () => {
  it("deletes a course from its menu after confirmation and refreshes the list", async () => {
    const { invalidateQueries, user } = await renderCourseList()

    await openCourseMenu({ title: "The walkthrough", user })
    await user.click(screen.getByRole("menuitem", { name: labels.actions.delete }))
    const confirm = within(await screen.findByRole("alertdialog"))

    expect(confirm.getByRole("heading", { name: "Delete this course?" })).toBeVisible()

    await user.click(confirm.getByRole("button", { name: "Delete course" }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("“The walkthrough” was deleted")
    })

    expect(deleteCoursesMutation.mutationFn).toHaveBeenCalledWith({ courseIds: [EDITED_COURSE.id] }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })
  })

  it("deletes the selected courses together after confirmation", async () => {
    vi.spyOn(deleteCoursesMutation, "mutationFn").mockResolvedValue({ ids: [EDITED_COURSE.id, DRAFT_COURSE_ID] })
    const { user } = await renderCourseList()

    await user.click(screen.getByRole("checkbox", { name: gridLabels.selection.selectPage }))
    const selection = within(screen.getByRole("region", { name: gridLabels.selection.region }))
    await user.click(selection.getByRole("button", { name: nameMatching("Delete 2 courses") }))
    const confirm = within(await screen.findByRole("alertdialog"))

    expect(confirm.getByRole("heading", { name: nameMatching("Delete 2 courses?") })).toBeVisible()

    await user.click(confirm.getByRole("button", { name: "Keep them" }))

    expect(deleteCoursesMutation.mutationFn).not.toHaveBeenCalled()

    await user.click(selection.getByRole("button", { name: nameMatching("Delete 2 courses") }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: nameMatching("Delete 2 courses") }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(formattedText({ message: labels.delete.success, values: { count: 2 } }))
    })

    expect(deleteCoursesMutation.mutationFn).toHaveBeenCalledWith({ courseIds: [EDITED_COURSE.id, DRAFT_COURSE_ID] }, expect.anything())
  })

  it("explains a failed deletion", async () => {
    vi.spyOn(deleteCoursesMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    const { user } = await renderCourseList()

    await openCourseMenu({ title: "The walkthrough", user })
    await user.click(screen.getByRole("menuitem", { name: labels.actions.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete course" }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})

describe("admin course order", () => {
  it("moves a course with the arrow keys on its handle and saves how far it moved", async () => {
    const { invalidateQueries, user } = await renderCourseList()

    const [handle] = screen.getAllByRole("button", { name: gridLabels.rows.handle })
    handle?.focus()
    await user.keyboard("{ArrowDown}")

    await waitFor(() => {
      expect(moveCourseMutation.mutationFn).toHaveBeenCalledWith({ courseId: EDITED_COURSE.id, offset: 1 }, expect.anything())
    })

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE.QUERY_KEYS.ALL })
    expect(screen.getAllByRole("row").map((row) => row.getAttribute("aria-rowindex"))).toStrictEqual(["1", "2", "3"])
    expect(screen.getByText("The walkthrough").closest("tr")).toHaveAttribute("aria-rowindex", "3")
  })

  it("explains a failed move and puts the course back", async () => {
    vi.spyOn(moveCourseMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.NOT_FOUND.code))
    const { user } = await renderCourseList()

    const [handle] = screen.getAllByRole("button", { name: gridLabels.rows.handle })
    handle?.focus()
    await user.keyboard("{ArrowDown}")

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
    await waitFor(() => {
      expect(screen.getByText("The walkthrough").closest("tr")).toHaveAttribute("aria-rowindex", "2")
    })
  })
})
