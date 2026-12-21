import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import type { LessonProgress } from "~/src/modules/lesson-progress/lesson-progress.types"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { CourseProgress } from "~/src/presentation/components/custom/admin/courses/course-progress"

import dashboardMessages from "~/messages/en-US/dashboard.courses.json"

const labels = dashboardMessages.progress

const courseRow = (overrides: Partial<LessonProgress["courseProgress"]> = {}): LessonProgress["courseProgress"] => ({
  completedLessons: 120,
  finished: 3,
  id: "walkthrough",
  learners: 12,
  lessons: 40,
  title: { "en-US": "The walkthrough", "pl-PL": "Przewodnik" },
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
      courseRow({ completedLessons: 0, finished: 0, id: "fresh", learners: 0, title: { "en-US": "Fresh course" } }),
    ])

    const [walkthrough, fresh] = within(screen.getByRole("list", { name: labels.title })).getAllByRole("listitem")

    expect(walkthrough).toHaveTextContent("The walkthrough12 learners40 lessons · 3 finished")
    expect(within(present(walkthrough)).getByRole("progressbar", { name: "Lessons completed in The walkthrough" })).toHaveAttribute(
      "aria-valuenow",
      "120",
    )
    expect(fresh).toHaveTextContent(`Fresh course0 learners${labels.noLearners}40 lessons · 0 finished`)
    expect(within(present(fresh)).queryByRole("progressbar")).toBeNull()
    expect(screen.getByRole("link", { name: `View all: ${labels.title}` })).toHaveAttribute("href", "/admin/courses")
  })

  it("shows at most the dashboard's preview of courses", () => {
    renderPanel(Array.from({ length: PREVIEW_PAGE_SIZE + 2 }, (_, index) => courseRow({ id: `course-${String(index)}` })))

    expect(within(screen.getByRole("list", { name: labels.title })).getAllByRole("listitem")).toHaveLength(PREVIEW_PAGE_SIZE)
  })

  it("leads to the first course before any course exists", () => {
    renderPanel([])

    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.getByText(labels.empty.title)).toBeVisible()
    expect(screen.getByRole("link", { name: labels.empty.action })).toHaveAttribute("href", "/admin/courses/create")
  })
})
