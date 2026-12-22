import { type ReactElement, Suspense } from "react"

import { QueryClient } from "@tanstack/react-query"
import { cleanup, screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { COURSE_ACCESS_TEST_MESSAGES, COURSE_ACCESS_TEST_NAMES } from "~/src/modules/course/__test__/fixtures/course-access.messages"
import { COURSE_ICON, COURSE_KIND, COURSE_LEVEL } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"

import { CourseUnlocks } from "~/src/presentation/components/custom/app/course-unlocks"
import { CourseUnlocksPending } from "~/src/presentation/components/custom/app/course-unlocks-pending"

import messages from "~/messages/en-US/components.custom.course-unlocks.json"

vi.mock(import("~/src/modules/lesson/lesson.access"), async (importOriginal) => {
  const { withTestCourseAccess } = await import("~/src/modules/course/__test__/fixtures/course-access")

  return withTestCourseAccess(importOriginal)
})

const CATALOGUE_KEY = catalogueQuery({ locale: I18N.DEFAULT_LOCALE }).queryKey

const course = ({ id, paid }: { readonly id: string; readonly paid: number }): Course["catalogueCourse"] => ({
  completed: 0,
  cover: null,
  durationMs: 0,
  icon: COURSE_ICON.BOOK_OPEN,
  id,
  kind: COURSE_KIND.COURSE,
  lessons: paid + 1,
  level: COURSE_LEVEL.BEGINNER,
  paid,
  previews: 1,
  recorded: 0,
  slug: id,
  summary: id,
  title: `Course ${id}`,
})

const render = ({ courses, ui }: { readonly courses?: Course["catalogue"]["courses"]; readonly ui: ReactElement }) => {
  const queryClient = new QueryClient()
  if (courses !== undefined) {
    queryClient.setQueryData(CATALOGUE_KEY, { courses, viewer: { mustConfirmEmail: false, signedIn: true, unlocked: false } })
  }

  return renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.DEFAULT_LOCALE}
        messages={{ ...getTestMessages(I18N.DEFAULT_LOCALE), ...COURSE_ACCESS_TEST_MESSAGES }}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <Suspense>{ui}</Suspense>
      </IntlProvider>
    ),
  })
}

afterEach(cleanup)

describe("course unlocks", () => {
  it("lists the courses with paid lessons, names what includes them and counts the locked lessons", () => {
    render({ courses: [course({ id: "a", paid: 2 }), course({ id: "b", paid: 0 }), course({ id: "c", paid: 1 })], ui: <CourseUnlocks /> })

    const region = screen.getByRole("region", {
      name: formattedText({ message: messages.title, values: { includedWith: COURSE_ACCESS_TEST_NAMES.offer } }),
    })

    expect(within(region).getByText("Your account cannot open 3 lessons in 2 courses yet.")).toBeVisible()
    expect(within(region).getByRole("link", { name: /Course a\s*2\slocked lessons/u })).toHaveAttribute("href", "/courses/a")
    expect(within(region).getByRole("link", { name: /Course c\s*1\slocked lesson$/u })).toHaveAttribute("href", "/courses/c")
    expect(within(region).queryByRole("link", { name: /Course b/u })).toBeNull()
  })

  it("is left out while no course has a paid lesson", () => {
    const { container } = render({ courses: [course({ id: "b", paid: 0 })], ui: <CourseUnlocks /> })

    expect(container).toBeEmptyDOMElement()
  })

  it("mirrors one row per course with paid lessons in the cached catalogue, and nothing before the catalogue loads", () => {
    const { container } = render({
      courses: [course({ id: "a", paid: 2 }), course({ id: "b", paid: 0 }), course({ id: "c", paid: 1 })],
      ui: <CourseUnlocksPending />,
    })

    expect(container.querySelectorAll(".divide-y > div")).toHaveLength(2)

    cleanup()

    expect(render({ ui: <CourseUnlocksPending /> }).container).toBeEmptyDOMElement()
  })
})
