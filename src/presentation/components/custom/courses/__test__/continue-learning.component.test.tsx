import type { JSX } from "react"

import { QueryClient } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import type { IntlError } from "use-intl"
import { IntlProvider } from "use-intl/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { JSON_NULL } from "~/src/platform/testing/lib/json-null"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { COURSE_ICON, COURSE_KIND, COURSE_LEVEL } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

import { ContinueLearning, loadContinueLearning } from "~/src/presentation/components/custom/courses/continue-learning"
import { ContinueLearningPending } from "~/src/presentation/components/custom/courses/courses-pending"

import messages from "~/messages/en-US/components.custom.continue-learning.json"
import { ROUTES } from "~/src/routes"

const CREATED = new Date("2026-10-01T09:00:00.000Z")
const READ_AT = new Date("2026-12-13T09:00:00.000Z")

const onIntlError = vi.fn<(error: IntlError) => void>()

const courseOf = (overrides: Partial<Course["currentCourse"]> = {}): Course["currentCourse"] => ({
  completed: 0,
  cover: JSON_NULL,
  createdAt: CREATED,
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

const renderCard = ({
  courses,
  ui = <ContinueLearning />,
}: {
  readonly courses: readonly Course["currentCourse"][] | undefined
  readonly ui?: JSX.Element
}) => {
  const queryClient = new QueryClient()
  if (courses !== undefined) {
    queryClient.setQueryData(currentCoursesQuery({ locale: "en-US" }).queryKey, { courses: [...courses] }, { updatedAt: READ_AT.getTime() })
  }

  return renderWithRouter({
    queryClient,
    router: createTestRouter({ path: ROUTES.APP.INDEX }),
    ui: (
      <IntlProvider
        formats={I18N.FORMATS}
        locale="en-US"
        messages={getTestMessages("en-US")}
        onError={onIntlError}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        {ui}
      </IntlProvider>
    ),
  })
}

afterEach(() => {
  onIntlError.mockReset()
})

describe("continue learning", () => {
  it("resumes the course opened last at its first unfinished lesson, with its progress", () => {
    renderCard({
      courses: [
        courseOf({ id: "older", lastOpenedAt: new Date("2026-12-01T09:00:00.000Z"), slug: "older", title: "Older course" }),
        courseOf({ completed: 2, lastOpenedAt: new Date("2026-12-11T09:00:00.000Z") }),
        courseOf({ id: "untouched", slug: "untouched", title: "Untouched course" }),
      ],
    })

    expect(screen.getByRole("heading", { level: 2, name: messages.title })).toBeVisible()
    expect(screen.getByRole("heading", { level: 3, name: "The walkthrough" })).toBeVisible()
    expect(screen.getByText("Next: First lesson")).toBeVisible()
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2")
    expect(screen.getByText("2 of 6 lessons · opened 2 days ago")).toBeVisible()
    expect(onIntlError).not.toHaveBeenCalled()
    expect(screen.getByRole("link", { name: messages.resume })).toHaveAttribute("href", "/courses/the-walkthrough/first-lesson")
    expect(screen.getByRole("link", { name: messages.all })).toHaveAttribute("href", ROUTES.COURSES)
  })

  it("offers to review a course whose open lessons are all finished", () => {
    renderCard({ courses: [courseOf({ completed: 6, lastOpenedAt: new Date("2026-12-12T09:00:00.000Z"), next: undefined })] })

    expect(screen.getByText(messages.finished)).toBeVisible()
    expect(screen.getByRole("link", { name: messages.review })).toHaveAttribute("href", "/courses/the-walkthrough")
  })

  it("points to the courses when none has been started", () => {
    renderCard({ courses: [courseOf()] })

    expect(screen.getByText(messages.none.title)).toBeVisible()
    expect(screen.getByRole("link", { name: messages.none.action })).toHaveAttribute("href", ROUTES.COURSES)
  })

  it("draws the skeleton of the state the card will show", () => {
    const { container, unmount } = renderCard({ courses: undefined, ui: <ContinueLearningPending /> })
    expect(container.querySelector(".aspect-video")).not.toBeNull()
    unmount()

    const empty = renderCard({ courses: [courseOf()], ui: <ContinueLearningPending /> })
    expect(empty.container.querySelector(".aspect-video")).toBeNull()
  })

  it("starts loading the account's courses without waiting for them", () => {
    const queryClient = new QueryClient()
    const query = vi.spyOn(queryClient, "query").mockResolvedValue({ courses: [] })

    loadContinueLearning({ locale: "en-US", queryClient })

    expect(query).toHaveBeenCalledWith(expect.objectContaining({ queryKey: currentCoursesQuery({ locale: "en-US" }).queryKey }))
  })
})
