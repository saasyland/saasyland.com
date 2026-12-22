import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { fill } from "~/src/platform/testing/lib/fill"
import { present } from "~/src/platform/testing/lib/present"

import { formattedText, nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import {
  COURSE_ICON,
  COURSE_KIND,
  COURSE_LEVEL,
  COURSE_MUTATION_KEYS,
  COURSE_QUERY_KEYS,
  COURSE_STATUS,
} from "~/src/modules/course/course.constants"
import type { createCourseMutation } from "~/src/modules/course/use-cases/create-course"
import type { deleteCoursesMutation } from "~/src/modules/course/use-cases/delete-courses"
import type { moveCourseMutation } from "~/src/modules/course/use-cases/move-course"
import type { updateCourseMutation } from "~/src/modules/course/use-cases/update-course"

import {
  COURSE,
  COURSE_ID,
  CREATED_ID,
  EDITOR,
  OTHER_COURSE_ID,
  chapterSection,
  clearAdminCourseRouters,
  fillPolishInPanel,
  lessonRow,
  renderAdminCourses,
} from "~/src/routes/__test__/fixtures/admin-course-router"
import { Route as CourseCreateRoute } from "~/src/routes/admin.courses.create"

import { renderAdminPage } from "~/src/presentation/components/custom/admin/__test__/fixtures"

import gridLabels from "~/messages/en-US/components.custom.data-grid.json"
import validations from "~/messages/en-US/course.validations.json"
import errors from "~/messages/en-US/errors.json"
import createLabels from "~/messages/en-US/pages.admin.courses.create.json"
import labels from "~/messages/en-US/pages.admin.courses.json"
import adminLabels from "~/messages/en-US/pages.admin.json"

const mutations = vi.hoisted(() => ({
  createCourse: vi.fn<NonNullable<typeof createCourseMutation.mutationFn>>(),
  deleteCourses: vi.fn<NonNullable<typeof deleteCoursesMutation.mutationFn>>(),
  moveCourse: vi.fn<NonNullable<typeof moveCourseMutation.mutationFn>>(),
  updateCourse: vi.fn<NonNullable<typeof updateCourseMutation.mutationFn>>(),
}))

vi.mock(import("~/src/modules/course/use-cases/create-course"), () => ({
  createCourseMutation: { mutationFn: mutations.createCourse, mutationKey: COURSE_MUTATION_KEYS.CREATE },
}))
vi.mock(import("~/src/modules/course/use-cases/update-course"), () => ({
  updateCourseMutation: { mutationFn: mutations.updateCourse, mutationKey: COURSE_MUTATION_KEYS.UPDATE },
}))
vi.mock(import("~/src/modules/course/use-cases/delete-courses"), () => ({
  deleteCoursesMutation: { mutationFn: mutations.deleteCourses, mutationKey: COURSE_MUTATION_KEYS.DELETE },
}))
vi.mock(import("~/src/modules/course/use-cases/move-course"), () => ({
  moveCourseMutation: { mutationFn: mutations.moveCourse, mutationKey: COURSE_MUTATION_KEYS.MOVE },
}))

const chooseLanguage = async ({
  locale,
  user,
}: {
  readonly locale: string
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  await user.click(screen.getByRole("button", { name: new RegExp(adminLabels.components.formLanguages.label, "u") }))
  await user.click(await screen.findByRole("option", { name: new RegExp(locale, "u") }))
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

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  mutations.createCourse.mockResolvedValue({ id: CREATED_ID })
  mutations.updateCourse.mockResolvedValue(COURSE)
  mutations.deleteCourses.mockResolvedValue({ ids: [COURSE_ID] })
  mutations.moveCourse.mockResolvedValue({ courseId: COURSE_ID })
})

afterEach(() => {
  cleanup()
  clearAdminCourseRouters()
  vi.restoreAllMocks()
})

const courseRow = (title: string): HTMLElement => {
  const row = present(screen.getByText(title).closest<HTMLElement>("tr"))

  return row
}

const openCourseMenu = async ({
  title,
  user,
}: {
  readonly title: string
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: `Actions for ${title}` }))

  return screen.findByRole("menu")
}

describe("admin course list", () => {
  it("lists every course with its place, type, status and lesson count", async () => {
    await renderAdminCourses({ path: "/admin/courses" })

    expect(screen.getByRole("heading", { level: 1, name: labels.title })).toBeVisible()

    const row = courseRow("The walkthrough")

    expect(within(row).getByText("/courses/the-walkthrough")).toBeVisible()
    expect(within(row).getByText(labels.form.kinds.course)).toBeVisible()
    expect(within(row).getByText(labels.form.statuses.published)).toBeVisible()
    expect(within(row).getByText("1")).toBeVisible()
    expect(within(row).getByText("2")).toBeVisible()
    expect(within(row).getAllByRole("button")).toHaveLength(2)
    expect(screen.getByRole("link", { name: labels.actions.create })).toHaveAttribute("href", "/admin/courses/create")
  })

  it("opens one menu per course with its editor, its public page once published, and its link", async () => {
    const { user } = await renderAdminCourses({ path: "/admin/courses" })

    const menu = await openCourseMenu({ title: "The walkthrough", user })

    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toStrictEqual([labels.actions.edit, labels.actions.view, labels.actions.copyLink, labels.actions.delete])
    expect(within(menu).getByRole("menuitem", { name: labels.actions.edit })).toHaveAttribute("href", `/admin/courses/${COURSE_ID}`)
    expect(within(menu).getByRole("menuitem", { name: labels.actions.view })).toHaveAttribute("href", "/courses/the-walkthrough")
    expect(within(menu).getByRole("menuitem", { name: labels.actions.view })).toHaveAttribute("target", "_blank")

    await user.keyboard("{Escape}")

    const draft = await openCourseMenu({ title: "One-off tutorial", user })

    expect(within(draft).queryByRole("menuitem", { name: labels.actions.view })).toBeNull()
  })

  it("copies a course's link and says when the browser refuses", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValueOnce().mockRejectedValueOnce(new Error("denied"))
    const { user } = await renderAdminCourses({ path: "/admin/courses" })
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })

    await user.click(
      within(await openCourseMenu({ title: "The walkthrough", user })).getByRole("menuitem", { name: labels.actions.copyLink }),
    )
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.actions.copied)
    })

    expect(writeText).toHaveBeenCalledWith(new URL("/courses/the-walkthrough", globalThis.location.origin).href)

    await user.click(
      within(await openCourseMenu({ title: "The walkthrough", user })).getByRole("menuitem", { name: labels.actions.copyLink }),
    )
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(labels.actions.copyFailed)
    })
  })

  it("deletes a course from its menu after confirmation and refreshes the list", async () => {
    const { invalidateQueries, user } = await renderAdminCourses({ path: "/admin/courses" })

    await user.click(
      within(await openCourseMenu({ title: "The walkthrough", user })).getByRole("menuitem", { name: labels.actions.delete }),
    )
    const confirm = await screen.findByRole("alertdialog")

    expect(within(confirm).getByRole("heading", { name: "Delete this course?" })).toBeVisible()

    await user.click(within(confirm).getByRole("button", { name: "Delete course" }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith("“The walkthrough” was deleted")
    })

    expect(mutations.deleteCourses).toHaveBeenCalledWith({ courseIds: [COURSE_ID] }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE_QUERY_KEYS.ALL })
  })

  it("deletes the selected courses together after confirmation", async () => {
    mutations.deleteCourses.mockResolvedValueOnce({ ids: [COURSE_ID, OTHER_COURSE_ID] })
    const { user } = await renderAdminCourses({ path: "/admin/courses" })

    await user.click(screen.getByRole("checkbox", { name: gridLabels.selection.selectPage }))
    const bar = screen.getByRole("region", { name: gridLabels.selection.region })
    await user.click(within(bar).getByRole("button", { name: nameMatching("Delete 2 courses") }))
    const confirm = await screen.findByRole("alertdialog")

    expect(within(confirm).getByRole("heading", { name: nameMatching("Delete 2 courses?") })).toBeVisible()

    await user.click(within(confirm).getByRole("button", { name: "Keep them" }))

    expect(mutations.deleteCourses).not.toHaveBeenCalled()

    await user.click(within(bar).getByRole("button", { name: nameMatching("Delete 2 courses") }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: nameMatching("Delete 2 courses") }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(formattedText({ message: labels.delete.success, values: { count: 2 } }))
    })

    expect(mutations.deleteCourses).toHaveBeenCalledWith({ courseIds: [COURSE_ID, OTHER_COURSE_ID] }, expect.anything())
  })
})

describe("admin course order and failures", () => {
  it("moves a course with the arrow keys on its handle and saves how far it moved", async () => {
    const { invalidateQueries, user } = await renderAdminCourses({ path: "/admin/courses" })

    const [first] = screen.getAllByRole("button", { name: gridLabels.rows.handle })
    first?.focus()
    await user.keyboard("{ArrowDown}")

    await waitFor(() => {
      expect(mutations.moveCourse).toHaveBeenCalledWith({ courseId: COURSE_ID, offset: 1 }, expect.anything())
    })

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE_QUERY_KEYS.ALL })
    expect(screen.getAllByRole("row").map((row) => row.getAttribute("aria-rowindex"))).toStrictEqual(["1", "2", "3"])

    const [movedTo] = screen.getAllByRole("row").toReversed()

    expect(within(present(movedTo)).getByText("The walkthrough")).toBeVisible()
  })

  it("explains a failed move and puts the course back", async () => {
    mutations.moveCourse.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses({ path: "/admin/courses" })

    const [first] = screen.getAllByRole("button", { name: gridLabels.rows.handle })
    first?.focus()
    await user.keyboard("{ArrowDown}")

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
    await waitFor(() => {
      const [, firstRow] = screen.getAllByRole("row")

      expect(within(present(firstRow)).getByText("The walkthrough")).toBeVisible()
    })
  })

  it("explains a failed deletion", async () => {
    mutations.deleteCourses.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses({ path: "/admin/courses" })

    await user.click(
      within(await openCourseMenu({ title: "The walkthrough", user })).getByRole("menuitem", { name: labels.actions.delete }),
    )
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete course" }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})

describe("admin course creation", () => {
  it("renders the course form with its translated title and controls", () => {
    renderAdminPage({ Page: CourseCreateRoute.options.component })

    expect(screen.getByRole("heading", { name: createLabels.metadata.title })).toBeVisible()
    expect(screen.getAllByRole("button").length).toBeGreaterThan(0)
  })

  it("explains what is missing before creating anything", async () => {
    const { user } = await renderAdminCourses({ path: "/admin/courses/create" })

    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await expect(screen.findAllByText(validations.defaultLocaleRequired)).resolves.toHaveLength(2)
    expect(screen.getByText(validations.slugInvalid)).toBeVisible()
    expect(mutations.createCourse).not.toHaveBeenCalled()
  })

  it("creates the course and opens its editor", async () => {
    const { router, user } = await renderAdminCourses({ path: "/admin/courses/create" })

    await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: "Build a SaaS", user })
    await fill({ field: screen.getByLabelText(labels.form.summary), text: "From zero.", user })
    await chooseLanguage({ locale: "pl-PL", user })

    expect(screen.getByText("Build a SaaS")).toHaveAttribute("lang", "en-US")

    await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: "Zbuduj SaaS", user })

    expect(screen.getByLabelText(labels.form.summary)).toHaveValue("")

    await fillPolishInPanel({ entries: [[labels.form.summary, "Od zera."]], user })
    await fill({ field: screen.getByLabelText(labels.form.slug), text: "build-a-saas", user })
    await chooseOption({ label: labels.form.kind, option: labels.form.kinds.project, user })
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/admin/courses/${CREATED_ID}`)
    })

    expect(mutations.createCourse).toHaveBeenCalledWith(
      {
        icon: COURSE_ICON.BOOK_OPEN,
        kind: COURSE_KIND.PROJECT,
        level: COURSE_LEVEL.BEGINNER,
        outcomes: {},
        prerequisites: {},
        slug: "build-a-saas",
        status: COURSE_STATUS.DRAFT,
        summary: { "en-US": "From zero.", "pl-PL": "Od zera." },
        title: { "en-US": "Build a SaaS", "pl-PL": "Zbuduj SaaS" },
      },
      expect.anything(),
    )
    expect(toast.success).toHaveBeenCalledWith(labels.form.created)
  })

  it("sets the level, the icon, the outcomes and the prerequisites in each language", async () => {
    const { user } = await renderAdminCourses({ path: "/admin/courses/create" })

    await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: "Build a SaaS", user })
    await fill({ field: screen.getByLabelText(labels.form.summary), text: "From zero.", user })
    await fill({ field: screen.getByLabelText(labels.form.slug), text: "build-a-saas", user })
    await chooseOption({ label: labels.form.level, option: labels.form.levels.advanced, user })
    await chooseOption({ label: labels.form.icon, option: labels.form.icons.rocket, user })
    await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
    await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
    await fill({ field: screen.getByLabelText("Outcome 1"), text: "Deploy", user })
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await expect(screen.findByText(validations.itemRequired)).resolves.toBeVisible()

    await user.click(screen.getByRole("button", { name: "Remove outcome 2" }))
    await chooseLanguage({ locale: "pl-PL", user })
    await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
    await fill({ field: screen.getByLabelText("Outcome 1"), text: "Wdróż", user })
    await chooseLanguage({ locale: "en-US", user })
    await user.click(screen.getByRole("button", { name: labels.form.prerequisites.add }))
    await fill({ field: screen.getByLabelText("Prerequisite 1"), text: "TypeScript", user })
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await waitFor(() => {
      expect(mutations.createCourse).toHaveBeenCalledWith(
        expect.objectContaining({
          icon: COURSE_ICON.ROCKET,
          level: COURSE_LEVEL.ADVANCED,
          outcomes: { "en-US": ["Deploy"], "pl-PL": ["Wdróż"] },
          prerequisites: { "en-US": ["TypeScript"] },
        }),
        expect.anything(),
      )
    })
  })

  it("keeps each outcome's text when one is removed, and moves focus to the next outcome, the previous one, then the add button", async () => {
    const { user } = await renderAdminCourses({ path: "/admin/courses/create" })

    for (const [index, text] of ["Deploy", "Bill", "Ship"].entries()) {
      await user.click(screen.getByRole("button", { name: labels.form.outcomes.add }))
      await fill({ field: screen.getByLabelText(`Outcome ${String(index + 1)}`), text, user })
    }

    await user.click(screen.getByRole("button", { name: "Remove outcome 1" }))

    expect(screen.getByLabelText("Outcome 1")).toHaveValue("Bill")
    expect(screen.getByLabelText("Outcome 2")).toHaveValue("Ship")
    expect(screen.getByLabelText("Outcome 1")).toHaveFocus()

    await user.click(screen.getByRole("button", { name: "Remove outcome 2" }))

    expect(screen.getByLabelText("Outcome 1")).toHaveFocus()

    await user.click(screen.getByRole("button", { name: "Remove outcome 1" }))

    expect(screen.getByRole("button", { name: labels.form.outcomes.add })).toHaveFocus()
  })

  it("ignores an empty selection from the native select", async () => {
    const { user } = await renderAdminCourses({ path: "/admin/courses/create" })

    const kindField = present(screen.getByText(labels.form.kind).closest("div"))
    fireEvent.change(within(kindField).getByRole("combobox", { hidden: true }), { target: { value: "" } })
    await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: "Build a SaaS", user })
    await fill({ field: screen.getByLabelText(labels.form.summary), text: "From zero.", user })
    await fill({ field: screen.getByLabelText(labels.form.slug), text: "build-a-saas", user })
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await waitFor(() => {
      expect(mutations.createCourse).toHaveBeenCalledWith(expect.objectContaining({ kind: COURSE_KIND.COURSE }), expect.anything())
    })
  })

  it("explains a slug that is already taken", async () => {
    mutations.createCourse.mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
    const { user } = await renderAdminCourses({ path: "/admin/courses/create" })

    await fill({ field: screen.getByLabelText(labels.form.courseTitle), text: "Again", user })
    await fill({ field: screen.getByLabelText(labels.form.summary), text: "Twice.", user })
    await fill({ field: screen.getByLabelText(labels.form.slug), text: "the-walkthrough", user })
    await user.click(screen.getByRole("button", { name: labels.form.create }))

    await expect(screen.findByText(validations.courseSlugTaken)).resolves.toBeVisible()
    expect(screen.getByLabelText(labels.form.slug)).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByLabelText(labels.form.slug)).toHaveFocus()
    expect(toast.error).not.toHaveBeenCalled()
  })
})

describe("admin course editor", () => {
  it("shows the course details and its curriculum", async () => {
    await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

    expect(screen.getByRole("heading", { level: 1, name: "The walkthrough" })).toBeVisible()
    expect(screen.getByRole("link", { name: labels.editor.view })).toHaveAttribute("href", "/courses/the-walkthrough")
    expect(screen.getByLabelText(labels.form.courseTitle)).toHaveValue("The walkthrough")
    expect(screen.getByLabelText(labels.form.slug)).toHaveValue("the-walkthrough")

    const boundaries = lessonRow("Boundaries")

    expect(within(boundaries).getByText("Boundaries take · 2:05")).toBeVisible()
    expect(within(boundaries).getByText(labels.lesson.accessLevels.preview)).toBeVisible()

    const sessions = lessonRow("Sessions")

    expect(within(sessions).getByText(labels.curriculum.video.none)).toBeVisible()
    expect(within(sessions).getByText(labels.lesson.statuses.draft)).toBeVisible()
    expect(within(chapterSection("Product")).getByText(labels.curriculum.noLessons)).toBeVisible()
  })

  it("saves the course details", async () => {
    const { invalidateQueries, user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

    await chooseOption({ label: labels.form.status, option: labels.form.statuses.draft, user })
    await user.click(screen.getByRole("button", { name: labels.form.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.form.saved)
    })

    expect(mutations.updateCourse).toHaveBeenCalledWith(
      {
        courseId: COURSE_ID,
        icon: COURSE.icon,
        kind: COURSE.kind,
        level: COURSE.level,
        outcomes: COURSE.outcomes,
        prerequisites: COURSE.prerequisites,
        slug: COURSE.slug,
        status: COURSE_STATUS.DRAFT,
        summary: COURSE.summary,
        title: COURSE.title,
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: COURSE_QUERY_KEYS.ALL })
  })

  it("links to the public page only once the course is published", async () => {
    await renderAdminCourses({
      editor: { ...EDITOR, course: { ...COURSE, status: COURSE_STATUS.DRAFT } },
      path: `/admin/courses/${COURSE_ID}`,
    })

    expect(screen.getByRole("heading", { level: 1, name: "The walkthrough" })).toBeVisible()
    expect(screen.queryByRole("link", { name: labels.editor.view })).toBeNull()
  })

  it("explains a failed save", async () => {
    mutations.updateCourse.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = await renderAdminCourses({ path: `/admin/courses/${COURSE_ID}` })

    await user.click(screen.getByRole("button", { name: labels.form.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})
