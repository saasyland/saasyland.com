import { getRequest } from "@tanstack/react-start/server"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { IDS, LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { getCoursesPageQuery } from "~/src/modules/course/use-cases/get-courses"

import { buildTitle } from "~/src/lib/seo/seo"
import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import { COURSE_GRID_ID } from "~/src/presentation/components/custom/admin/courses/course-columns"

import { ROUTES } from "~/src/routes"

const ADMINISTRATOR = { role: AUTH.ROLE.ADMIN, userId: USERS.VISITOR }
const MISSING_ID = "01960000-0000-7000-8000-00000000dead"

beforeEach(seedCatalogue)

describe("admin course loaders", () => {
  it("reads the first page of the courses", async () => {
    const router = await openPage({ account: ADMINISTRATOR, path: ROUTES.ADMIN.COURSES.INDEX })

    expect(router.options.context.queryClient.getQueryData(getCoursesPageQuery().queryKey)).toHaveProperty("total", 3)
  })

  it("reads the courses at the page size the administrator's courses grid stored in its cookie", async () => {
    const stored = encodeURIComponent(JSON.stringify({ pageSize: PAGINATION.PAGE_SIZE.MAX }))
    const router = await openPage({
      account: ADMINISTRATOR,
      path: ROUTES.ADMIN.COURSES.INDEX,

      seed: () => {
        vi.mocked(getRequest).mockReturnValue(
          new Request(getRequest(), { headers: { cookie: `${TABLE.COOKIE.PREFIX}${COURSE_GRID_ID}=${stored}` } }),
        )
      },
    })
    const { queryClient } = router.options.context

    expect(queryClient.getQueryData(getCoursesPageQuery({ pageSize: PAGINATION.PAGE_SIZE.MAX }).queryKey)).toHaveProperty("total", 3)
    expect(queryClient.getQueryState(getCoursesPageQuery().queryKey)).toBeUndefined()
  })

  it("titles the editor after the course and reads its curriculum", async () => {
    const router = await openPage({ account: ADMINISTRATOR, path: `${ROUTES.ADMIN.COURSES.INDEX}/${IDS.COURSE}` })

    expect(leafMatch(router).meta).toContainEqual({
      title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: "The walkthrough" }),
    })
    expect(router.options.context.queryClient.getQueryData(courseEditorQuery({ courseId: IDS.COURSE }).queryKey)).toHaveProperty(
      "chapters.length",
      2,
    )
  })

  it("titles the lesson editor after the lesson and its course", async () => {
    const router = await openPage({
      account: ADMINISTRATOR,
      path: `${ROUTES.ADMIN.COURSES.INDEX}/${IDS.COURSE}/lessons/${LESSON_IDS.PAID}`,
    })

    expect(leafMatch(router).meta).toContainEqual({
      title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: "Billing · The walkthrough" }),
    })
  })

  it.each([
    `${ROUTES.ADMIN.COURSES.INDEX}/${MISSING_ID}`,
    `${ROUTES.ADMIN.COURSES.INDEX}/${MISSING_ID}/lessons/${LESSON_IDS.PAID}`,
    `${ROUTES.ADMIN.COURSES.INDEX}/${IDS.COURSE}/lessons/${MISSING_ID}`,
  ])("answers %s with not found", async (path) => {
    const router = await openPage({ account: ADMINISTRATOR, path })

    expect(router.state.matches.map(({ status }) => status)).toContain("notFound")
  })

  it.each([ROUTES.ADMIN.COURSES.INDEX, ROUTES.ADMIN.COURSES.CREATE])("opens %s for an editor", async (path) => {
    const router = await openPage({ account: { role: AUTH.ROLE.EDITOR }, path })

    expect(leafMatch(router).status).toBe("success")
  })

  it("stops a customer before the courses load", async () => {
    const router = await openPage({ account: {}, path: ROUTES.ADMIN.COURSES.INDEX })

    expect(router.state.matches).toStrictEqual([])
  })
})
