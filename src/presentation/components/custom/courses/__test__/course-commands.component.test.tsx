import type { QueryClient } from "@tanstack/react-query"
import { within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { COURSE_ICON, COURSE_KIND, COURSE_LEVEL } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

import { renderAppPalette } from "~/src/presentation/components/custom/app/__test__/app-palette.fixtures"

import paletteMessages from "~/messages/en-US/components.custom.command-palette.json"
import courseCommandsMessages from "~/messages/en-US/components.custom.course-commands.json"

const courseOf = (overrides: Partial<Course["currentCourse"]> = {}): Course["currentCourse"] => ({
  completed: 0,
  cover: null,
  createdAt: new Date("2026-10-01T09:00:00.000Z"),
  icon: COURSE_ICON.BOOK_OPEN,
  id: "course-1",
  kind: COURSE_KIND.COURSE,
  lastOpenedAt: undefined,
  lessons: 6,
  level: COURSE_LEVEL.BEGINNER,
  locked: 0,
  next: { slug: "first-lesson", title: "First lesson" },
  slug: "the-walkthrough",
  summary: "How it works.",
  title: "The walkthrough",
  ...overrides,
})

const withCourses =
  (courses: readonly Course["currentCourse"][]) =>
  (queryClient: QueryClient): void => {
    queryClient.setQueryData(currentCoursesQuery({ locale: I18N.DEFAULT_LOCALE }).queryKey, { courses: [...courses] })
  }

const FINISHED = courseOf({ lastOpenedAt: new Date("2026-12-11T09:00:00.000Z"), next: undefined })

const COURSES = [
  courseOf({ id: "older", lastOpenedAt: new Date("2026-12-01T09:00:00.000Z"), slug: "older", title: "Older course" }),
  courseOf({ lastOpenedAt: new Date("2026-12-11T09:00:00.000Z") }),
]

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("courses in the workspace palette", () => {
  it("resumes the course opened last at its next lesson and lists every course the account can open", async () => {
    const { navigate, open, preloadRoute, user } = renderAppPalette(withCourses(COURSES))

    const courses = within(await open()).getByRole("group", { name: courseCommandsMessages.courses })
    const items = within(courses).getAllByRole("menuitem")
    const [resumeItem] = items

    expect(items.map((item) => item.textContent)).toStrictEqual([
      `${formattedText({ message: courseCommandsMessages.resume, values: { course: "The walkthrough" } })}First lesson`,
      "Older courseHow it works.",
      "The walkthroughHow it works.",
    ])

    await user.hover(present(resumeItem))
    const lesson = { params: { course: "the-walkthrough", lesson: "first-lesson" }, to: "/courses/$course/$lesson" }

    expect(preloadRoute).toHaveBeenLastCalledWith(lesson)

    await user.click(present(resumeItem))

    expect(navigate).toHaveBeenLastCalledWith(lesson)
  })

  it("opens a course's page", async () => {
    const { navigate, open, preloadRoute, user } = renderAppPalette(withCourses(COURSES))

    const course = within(await open()).getByRole("menuitem", { name: /^Older course/u })
    await user.hover(course)
    const page = { params: { course: "older" }, to: "/courses/$course" }

    expect(preloadRoute).toHaveBeenLastCalledWith(page)

    await user.click(course)

    expect(navigate).toHaveBeenLastCalledWith(page)
  })

  it("offers no resume when the course opened last is finished, or nothing was opened yet", async () => {
    const { open } = renderAppPalette(withCourses([FINISHED]))

    const courses = within(await open()).getByRole("group", { name: courseCommandsMessages.courses })

    expect(
      within(courses)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toStrictEqual(["The walkthroughHow it works."])
  })

  it("lists no course while the account's courses load", async () => {
    vi.stubGlobal("fetch", () => Promise.withResolvers<Response>().promise)
    const { open, queryClient } = renderAppPalette()
    queryClient.removeQueries({ queryKey: currentCoursesQuery({ locale: I18N.DEFAULT_LOCALE }).queryKey })

    const dialog = await open()

    expect(within(dialog).queryByRole("group", { name: courseCommandsMessages.courses })).toBeNull()
    expect(within(dialog).getByRole("group", { name: paletteMessages.groups.pages })).toBeVisible()
  })
})
