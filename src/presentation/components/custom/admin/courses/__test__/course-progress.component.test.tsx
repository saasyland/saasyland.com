import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import type { LessonProgress } from "~/src/modules/lesson-progress/lesson-progress.types"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"

import { present } from "~/src/lib/testing/lib/present"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { CourseProgress } from "~/src/presentation/components/custom/admin/courses/course-progress"

import dashboardMessages from "~/messages/en-US/dashboard.courses.json"
import { ROUTES } from "~/src/routes"

const labels = dashboardMessages.progress

const courseRow = (overrides: Partial<LessonProgress["courseProgress"]> = {}): LessonProgress["courseProgress"] => ({
  completedLessons: 120,
  finished: 3,
  id: "walkthrough",
  learners: 12,
  lessons: 40,
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "The walkthrough", [I18N.SUPPORTED_LOCALE.PL_PL]: "Przewodnik" },
  ...overrides,
})

const renderPanel = (rows: LessonProgress["courseProgress"][]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(courseProgressQuery.queryKey, { learners: 12, rows })

  return renderAdmin({ queryClient, ui: <CourseProgress /> })
}

describe("course progress panel", () => {
  it("lists each course with its learners, the share of its lessons they completed and those who finished it", () => {
    renderPanel([
      courseRow(),
      courseRow({ completedLessons: 0, finished: 0, id: "fresh", learners: 0, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Fresh course" } }),
    ])

    const [walkthrough, fresh] = within(screen.getByRole("list", { name: labels.title })).getAllByRole("listitem")

    expect(walkthrough).toHaveTextContent("The walkthrough12 learners40 lessons · 3 finished")
    expect(within(present(walkthrough)).getByRole("progressbar", { name: "Lessons completed in The walkthrough" })).toHaveAttribute(
      "aria-valuenow",
      "120",
    )
    expect(fresh).toHaveTextContent(`Fresh course0 learners${labels.noLearners}40 lessons · 0 finished`)
    expect(within(present(fresh)).queryByRole("progressbar")).toBeNull()
    expect(screen.getByRole("link", { name: `View all: ${labels.title}` })).toHaveAttribute("href", ROUTES.ADMIN.COURSES.INDEX)
  })

  it("shows at most the dashboard's preview of courses", () => {
    renderPanel(Array.from({ length: PAGINATION.PAGE_SIZE.PREVIEW + 2 }, (_, index) => courseRow({ id: `course-${index}` })))

    expect(within(screen.getByRole("list", { name: labels.title })).getAllByRole("listitem")).toHaveLength(PAGINATION.PAGE_SIZE.PREVIEW)
  })

  it("leads to the first course before any course exists", () => {
    renderPanel([])

    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.getByText(labels.empty.title)).toBeVisible()
    expect(screen.getByRole("link", { name: labels.empty.action })).toHaveAttribute("href", ROUTES.ADMIN.COURSES.CREATE)
  })
})
