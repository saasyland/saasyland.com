import { getRequest } from "@tanstack/react-start/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import { DATA_GRID_COOKIE } from "~/src/modules/_core/constants/data-grid"
import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { IDS, LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { getCoursesPageQuery } from "~/src/modules/course/use-cases/get-courses"

import { expectLocalizedAdminPage, loadAsAdmin } from "~/src/routes/__test__/fixtures/admin-router"

import { COURSE_GRID_ID } from "~/src/presentation/components/custom/admin/courses/course-columns"

const MISSING_ID = "01960000-0000-7000-8000-00000000dead"

const ADMIN_SESSION = createAuthSessionFixture({ role: ROLE_CODES.ADMIN, userId: USERS.VISITOR })

beforeEach(async () => {
  await seedCatalogue()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("admin course route loaders", () => {
  it("loads localized metadata for an authorized administrator", async () => {
    expectLocalizedAdminPage(await loadAsAdmin({ path: "/admin/courses/create", session: ADMIN_SESSION }))
  })

  it("loads the course list with its page metadata", async () => {
    const router = await loadAsAdmin({ path: "/admin/courses", session: ADMIN_SESSION })

    expect(leafRouteMatch(router)?.loaderData).toHaveProperty("metadata.title", "Courses")
    expect(router.options.context.queryClient.getQueryData(getCoursesPageQuery().queryKey)).toHaveProperty("total", 3)
  })

  it("loads the course list at the page size the administrator's courses grid stored in its cookie", async () => {
    const pageSize = MAX_PAGE_SIZE
    const stored = encodeURIComponent(JSON.stringify({ pageSize }))
    vi.mocked(getRequest).mockReturnValue(
      new Request("http://127.0.0.1:3000/admin/courses", { headers: { cookie: `${DATA_GRID_COOKIE.PREFIX}${COURSE_GRID_ID}=${stored}` } }),
    )
    const router = await loadAsAdmin({ path: "/admin/courses", session: ADMIN_SESSION })
    const { queryClient } = router.options.context

    expect(queryClient.getQueryData(getCoursesPageQuery({ pageSize }).queryKey)).toHaveProperty("total", 3)
    expect(queryClient.getQueryState(getCoursesPageQuery().queryKey)).toBeUndefined()
  })

  it("loads the create page with its page metadata", async () => {
    const router = await loadAsAdmin({ path: "/admin/courses/create", session: ADMIN_SESSION })

    expect(leafRouteMatch(router)?.loaderData).toHaveProperty("metadata.title", "New course")
  })

  it("titles the editor after the course and loads its curriculum", async () => {
    const router = await loadAsAdmin({ path: `/admin/courses/${IDS.COURSE}`, session: ADMIN_SESSION })

    expect(leafRouteMatch(router)?.loaderData).toStrictEqual({
      locale: "en-US",
      pathname: `/admin/courses/${IDS.COURSE}`,
      title: "The walkthrough",
    })
    expect(router.options.context.queryClient.getQueryData(courseEditorQuery({ courseId: IDS.COURSE }).queryKey)).toHaveProperty(
      "chapters.length",
      2,
    )
  })

  it("titles the lesson editor after the lesson and its course", async () => {
    const router = await loadAsAdmin({ path: `/admin/courses/${IDS.COURSE}/lessons/${LESSON_IDS.PAID}`, session: ADMIN_SESSION })

    expect(leafRouteMatch(router)?.loaderData).toStrictEqual({
      locale: "en-US",
      pathname: `/admin/courses/${IDS.COURSE}/lessons/${LESSON_IDS.PAID}`,
      title: "Billing · The walkthrough",
    })
  })

  it.each([`/admin/courses/${IDS.COURSE}/lessons/${MISSING_ID}`, `/admin/courses/${MISSING_ID}/lessons/${LESSON_IDS.PAID}`])(
    "answers %s with not found",
    async (path) => {
      const router = await loadAsAdmin({ path, session: ADMIN_SESSION })

      expect(router.state.matches.map(({ status }) => status)).toContain("notFound")
    },
  )

  it("answers a missing course with not found", async () => {
    const router = await loadAsAdmin({ path: `/admin/courses/${MISSING_ID}`, session: ADMIN_SESSION })

    expect(router.state.matches.map(({ status }) => status)).toContain("notFound")
  })

  it.each(["/admin/courses", "/admin/courses/create"])("opens %s for an editor", async (path) => {
    const router = await loadAsAdmin({ path, session: createAuthSessionFixture({ role: ROLE_CODES.EDITOR }) })

    expect(leafRouteMatch(router)?.status).toBe("success")
  })

  it("stops a customer at /admin/courses", async () => {
    const router = await loadAsAdmin({ path: "/admin/courses", session: createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }) })

    expect(router.state.matches).toStrictEqual([])
  })
})
