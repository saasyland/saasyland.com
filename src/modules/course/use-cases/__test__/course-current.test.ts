import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { IDS, LESSON_IDS, USERS, recordProgress, seedCatalogue, takeVideoOff } from "~/src/modules/course/__test__/fixtures/catalogue"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

vi.mock(import("~/src/modules/lesson/lesson.server"), async (importOriginal) => {
  const { withTestCourseAccess } = await import("~/src/modules/course/__test__/fixtures/course-access")

  return withTestCourseAccess(importOriginal)
})

const EARLIER = new Date("2026-12-01T09:00:00.000Z")
const LATER = new Date("2026-12-03T09:00:00.000Z")

const currentCourses = () => executeQuery(currentCoursesQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US }))

beforeEach(async () => {
  await seedCatalogue()
})

afterEach(() => {
  vi.useRealTimers()
})

describe("getCurrentCourses", () => {
  it("lists the published courses the account can open, in curriculum order, with nothing started", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    const { courses } = await currentCourses()

    expect(courses).toStrictEqual([
      expect.objectContaining({
        completed: 0,
        id: IDS.COURSE,
        lastOpenedAt: undefined,
        lessons: 4,
        locked: 2,
        next: { slug: "boundaries", title: "Boundaries" },
        slug: "the-walkthrough",
        title: "The walkthrough",
      }),
    ])
  })

  it("counts finished lessons, takes the latest activity and points to the first unfinished lesson the account can open", async () => {
    signInAs({ id: USERS.ENTITLED, role: AUTH.ROLE.CUSTOMER })
    await recordProgress({ completedAt: EARLIER, lessonId: LESSON_IDS.PREVIEW, positionMs: 0, userId: USERS.ENTITLED })
    await recordProgress({ lessonId: LESSON_IDS.ACCOUNT, positionMs: 1000, userId: USERS.ENTITLED })

    const {
      courses: [walkthrough],
    } = await currentCourses()

    expect(walkthrough).toMatchObject({ completed: 1, locked: 0, next: { slug: "sessions", title: "Sessions" } })
    expect(walkthrough?.lastOpenedAt).toBeInstanceOf(Date)
  })

  it("returns the moment it read them, from which the page counts how long ago a course was opened", async () => {
    vi.useFakeTimers({ now: LATER, toFake: ["Date"] })
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    const { readAt } = await currentCourses()

    expect(readAt).toStrictEqual(LATER)
  })

  it("skips a lesson that is still being recorded and has no next lesson once every open lesson is finished", async () => {
    signInAs({ id: USERS.ENTITLED, role: AUTH.ROLE.CUSTOMER })
    await takeVideoOff(LESSON_IDS.PAID)
    await Array.fromAsync([LESSON_IDS.PREVIEW, LESSON_IDS.ACCOUNT], (lessonId) =>
      recordProgress({ completedAt: LATER, lessonId, positionMs: 0, userId: USERS.ENTITLED }),
    )

    const {
      courses: [walkthrough],
    } = await currentCourses()

    expect(walkthrough).toMatchObject({ completed: 2, lessons: 4, next: undefined })
  })

  it("localizes the course and the next lesson", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    const { courses } = await executeQuery(currentCoursesQuery({ locale: I18N.SUPPORTED_LOCALE.PL_PL }))

    expect(courses.map(({ next, title }) => [title, next?.title])).toStrictEqual([["Przewodnik", "Granice"]])
  })
})
