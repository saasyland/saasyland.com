import type { JSX } from "react"

import { QueryClient } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import type { IntlError } from "use-intl"
import { IntlProvider } from "use-intl/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSES_READ_AT, currentCourse } from "~/src/modules/course/__test__/fixtures/current-course"
import type { Course } from "~/src/modules/course/course.types"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { ContinueLearning } from "~/src/presentation/components/custom/courses/continue-learning"
import { ContinueLearningPending } from "~/src/presentation/components/custom/courses/continue-learning-pending"

import messages from "~/messages/en-US/components.custom.continue-learning.json"
import { ROUTES } from "~/src/routes"

const onIntlError = vi.fn<(error: IntlError) => void>()

const renderCard = ({
  courses,
  ui = <ContinueLearning />,
}: {
  readonly courses?: readonly Course["currentCourse"][]
  readonly ui?: JSX.Element
}) => {
  const queryClient = new QueryClient()
  if (courses) {
    queryClient.setQueryData(currentCoursesQuery({ locale: I18N.DEFAULT_LOCALE }).queryKey, {
      courses: [...courses],
      readAt: COURSES_READ_AT,
    })
  }

  return renderWithRouter({
    queryClient,
    router: createTestRouter({ path: ROUTES.APP.INDEX }),
    ui: (
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.DEFAULT_LOCALE}
        messages={getTestMessages(I18N.DEFAULT_LOCALE)}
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
        currentCourse({ id: "older", lastOpenedAt: new Date("2026-12-01T09:00:00.000Z"), slug: "older", title: "Older course" }),
        currentCourse({ completed: 2, lastOpenedAt: new Date("2026-12-11T09:00:00.000Z") }),
        currentCourse({ id: "untouched", slug: "untouched", title: "Untouched course" }),
      ],
    })

    expect(screen.getByRole("heading", { level: 2, name: messages.title })).toBeVisible()
    expect(screen.getByRole("heading", { level: 3, name: "The walkthrough" })).toBeVisible()
    expect(screen.getByText("Next: First lesson")).toBeVisible()
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2")
    expect(screen.getByText("2 of 6 lessons · opened 2 days ago")).toBeVisible()
    expect(onIntlError).not.toHaveBeenCalled()
    expect(screen.getByRole("link", { name: messages.resume })).toHaveAttribute("href", "/courses/the-walkthrough/first-lesson")
    expect(screen.getByRole("link", { name: messages.all })).toHaveAttribute("href", ROUTES.COURSES.INDEX)
  })

  it("offers to review a course whose open lessons are all finished", () => {
    renderCard({ courses: [currentCourse({ completed: 6, lastOpenedAt: new Date("2026-12-12T09:00:00.000Z"), next: undefined })] })

    expect(screen.getByText(messages.finished)).toBeVisible()
    expect(screen.getByRole("link", { name: messages.review })).toHaveAttribute("href", "/courses/the-walkthrough")
  })

  it("points to the courses when none has been started", () => {
    renderCard({ courses: [currentCourse()] })

    expect(screen.getByText(messages.none.title)).toBeVisible()
    expect(screen.getByRole("link", { name: messages.none.action })).toHaveAttribute("href", ROUTES.COURSES.INDEX)
  })

  it("draws the skeleton of the state the card will show", () => {
    const { container, unmount } = renderCard({ ui: <ContinueLearningPending /> })

    expect(container.querySelector(".aspect-video")).not.toBeNull()

    unmount()

    const empty = renderCard({ courses: [currentCourse()], ui: <ContinueLearningPending /> })

    expect(empty.container.querySelector(".aspect-video")).toBeNull()
  })
})
