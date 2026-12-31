import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lessonTitleQuery } from "~/src/modules/lesson/use-cases/get-lesson-title"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const MISSING_ID = "01960000-0000-7000-8000-00000000dead"

beforeEach(async () => {
  await seedCatalogue()
})

describe("getLessonTitle", () => {
  it("names a lesson and its course in every language they are written in", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(lessonTitleQuery({ lessonId: LESSON_IDS.PREVIEW }))).resolves.toStrictEqual({
      title: {
        course: { [I18N.SUPPORTED_LOCALE.EN_US]: "The walkthrough", [I18N.SUPPORTED_LOCALE.PL_PL]: "Przewodnik" },
        lesson: { [I18N.SUPPORTED_LOCALE.EN_US]: "Boundaries", [I18N.SUPPORTED_LOCALE.PL_PL]: "Granice" },
      },
    })
    expect(lessonTitleQuery({ lessonId: LESSON_IDS.PREVIEW }).queryKey).toStrictEqual([
      ...LESSON.QUERY_KEYS.TITLE,
      { lessonId: LESSON_IDS.PREVIEW },
    ])
  })

  it("returns no title for a lesson that was deleted", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(lessonTitleQuery({ lessonId: MISSING_ID }))).resolves.toStrictEqual({ title: undefined })
  })

  it("rejects a caller without the permission to read courses", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(lessonTitleQuery({ lessonId: LESSON_IDS.PREVIEW }))).rejects.toMatchObject({
      code: ERROR_CODES.FORBIDDEN.code,
    })
  })
})
