import { describe, expect, it } from "vite-plus/test"

import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { breadcrumbDividers } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminCourseCreatePending } from "~/src/presentation/components/custom/admin/courses/admin-course-create-pending"
import { AdminCourseEditorPending } from "~/src/presentation/components/custom/admin/courses/admin-course-editor-pending"
import { AdminCourseSectionPending } from "~/src/presentation/components/custom/admin/courses/admin-course-section-pending"
import { AdminCoursesPending } from "~/src/presentation/components/custom/admin/courses/admin-courses-pending"
import { AdminLessonEditorPending } from "~/src/presentation/components/custom/admin/courses/admin-lesson-editor-pending"

import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const COURSE_ID = "01960000-0000-7000-8000-00000000c001"

describe("admin course skeletons", () => {
  it.each([
    [ROUTES.ADMIN.COURSES.INDEX, AdminPending, AdminCoursesPending],
    [ROUTES.ADMIN.COURSES.CREATE, AdminPending, AdminCourseCreatePending],
    [ROUTES.ADMIN.COURSES.INDEX, AdminCourseSectionPending, AdminCoursesPending],
    ["/pl-PL/admin/courses/create", AdminCourseSectionPending, AdminCourseCreatePending],
    [`/admin/courses/${COURSE_ID}`, AdminCourseSectionPending, AdminCourseEditorPending],
    [`/admin/courses/${COURSE_ID}/lessons/lesson-sessions`, AdminCourseSectionPending, AdminLessonEditorPending],
  ])("renders the skeleton of the page at %s", (path, Layout, Page) => {
    const page = markupOf(<Page />)
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <Layout /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })

  it("draws the breadcrumb trail of /admin/courses/create", () => {
    const { container } = renderWithRouter({
      router: createTestRouter({ path: ROUTES.ADMIN.COURSES.CREATE, routeTree }),
      ui: <AdminPending />,
    })

    expect(breadcrumbDividers(container)).toHaveLength(2)
  })
})
