import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { COURSE_ICON, COURSE_KIND, COURSE_LEVEL } from "~/src/modules/course/course.constants"
import { lastOpenedCourse, loadContinueLearning } from "~/src/modules/course/course.continue-learning"
import type { Course } from "~/src/modules/course/course.types"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

const courseOf = (overrides: Partial<Course["currentCourse"]>): Course["currentCourse"] => ({
  completed: 0,
  cover: null,
  createdAt: new Date("2026-10-01T09:00:00.000Z"),
  icon: COURSE_ICON.BOOK_OPEN,
  id: "course",
  kind: COURSE_KIND.COURSE,
  lastOpenedAt: undefined,
  lessons: 6,
  level: COURSE_LEVEL.BEGINNER,
  locked: 0,
  next: undefined,
  slug: "the-walkthrough",
  summary: "How it works.",
  title: "The walkthrough",
  ...overrides,
})

describe("loadContinueLearning", () => {
  it("starts loading the account's courses without waiting for them", () => {
    const queryClient = new QueryClient()
    const query = vi.spyOn(queryClient, "query").mockResolvedValue({ courses: [] })

    loadContinueLearning({ locale: I18N.DEFAULT_LOCALE, queryClient })

    expect(query).toHaveBeenCalledWith(expect.objectContaining({ queryKey: currentCoursesQuery({ locale: I18N.DEFAULT_LOCALE }).queryKey }))
  })
})

describe("lastOpenedCourse", () => {
  it("picks the course opened most recently and skips the ones never opened", () => {
    const older = courseOf({ id: "older", lastOpenedAt: new Date("2026-12-01T09:00:00.000Z") })
    const latest = courseOf({ id: "latest", lastOpenedAt: new Date("2026-12-11T09:00:00.000Z") })

    expect(lastOpenedCourse([older, courseOf({ id: "untouched" }), latest])).toStrictEqual({
      course: latest,
      openedAt: latest.lastOpenedAt,
    })
  })

  it("finds none when no course has been opened", () => {
    expect(lastOpenedCourse([courseOf({})])).toBeUndefined()
  })
})
