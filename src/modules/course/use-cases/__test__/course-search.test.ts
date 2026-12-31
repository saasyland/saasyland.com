import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { IDS, LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { searchCoursesQuery } from "~/src/modules/course/use-cases/search-courses"
import { searchLessonsQuery } from "~/src/modules/lesson/use-cases/search-lessons"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

import { ROUTES } from "~/src/routes"

beforeEach(async () => {
  await seedCatalogue()
})

describe("searchCourses", () => {
  it("finds a course by its title in any language or by its slug and names it in the admin's language", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const walkthrough = { detail: "the-walkthrough", id: IDS.COURSE, to: `${ROUTES.ADMIN.COURSES.INDEX}/${IDS.COURSE}` }

    await expect(executeQuery(searchCoursesQuery({ locale: I18N.SUPPORTED_LOCALE.PL_PL, text: "walkthrough" }))).resolves.toStrictEqual([
      { ...walkthrough, title: "Przewodnik" },
    ])
    await expect(executeQuery(searchCoursesQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, text: "PRZEWOD" }))).resolves.toStrictEqual([
      { ...walkthrough, title: "The walkthrough" },
    ])
    await expect(executeQuery(searchCoursesQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, text: "one-off" }))).resolves.toHaveLength(1)
  })

  it("never matches the language codes the titles are stored under", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(
      executeQuery(searchCoursesQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, text: I18N.SUPPORTED_LOCALE.EN_US })),
    ).resolves.toStrictEqual([])
  })

  it("refuses a caller who may not read courses", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(searchCoursesQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, text: "walk" }))).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
  })
})

describe("searchLessons", () => {
  it("finds a lesson by its title in any language or its slug, names its course and links to its editor", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(searchLessonsQuery({ locale: I18N.SUPPORTED_LOCALE.PL_PL, text: "granice" }))).resolves.toStrictEqual([
      {
        detail: "Przewodnik",
        id: LESSON_IDS.PREVIEW,
        title: "Granice",
        to: `${ROUTES.ADMIN.COURSES.INDEX}/${IDS.COURSE}/lessons/${LESSON_IDS.PREVIEW}`,
      },
    ])
    await expect(executeQuery(searchLessonsQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, text: "billing" }))).resolves.toMatchObject([
      { detail: "The walkthrough", id: LESSON_IDS.PAID, title: "Billing" },
    ])
  })

  it("refuses a caller who may not read courses", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(searchLessonsQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, text: "billing" }))).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
  })
})
