import { type JSX, type ReactElement, Suspense } from "react"

import { QueryClient } from "@tanstack/react-query"
import { cleanup, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { COURSE_ICON, COURSE_KIND, COURSE_LEVEL } from "~/src/modules/course/course.constants"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { CUSTOMER_PAGE, queryLessonPage, setCoursePage } from "~/src/routes/__test__/fixtures/course-pages"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"
import type { useLessonPage } from "~/src/hooks/use-lesson-page"

import { CourseUnlocks } from "~/src/presentation/components/custom/app/course-unlocks"
import { LockedLesson } from "~/src/presentation/components/custom/courses/locked-lesson"

import { ROUTES } from "~/src/routes"

const lessonPage = vi.hoisted(() => vi.fn<typeof useLessonPage>())

vi.mock(import("~/src/hooks/use-lesson-page"), () => ({ useLessonPage: lessonPage }))

beforeEach(async () => {
  setCoursePage(CUSTOMER_PAGE)
  lessonPage.mockReturnValue(await queryLessonPage("billing"))
})

const CATALOGUE = {
  courses: [
    {
      completed: 0,
      cover: null,
      durationMs: 0,
      icon: COURSE_ICON.BOOK_OPEN,
      id: "walkthrough",
      kind: COURSE_KIND.COURSE,
      lessons: 4,
      level: COURSE_LEVEL.BEGINNER,
      paid: 2,
      previews: 1,
      recorded: 0,
      slug: "the-walkthrough",
      summary: "How it works.",
      title: "The walkthrough",
    },
  ],
  viewer: { mustConfirmEmail: false, signedIn: true, unlocked: false },
}

const Names = (): JSX.Element => {
  const { holders, offer } = useCourseAccessNames()

  return (
    <>
      <p>{holders}</p>
      <p>{offer}</p>
    </>
  )
}

const renderIn = ({ locale, ui }: { readonly locale: SupportedLocale; readonly ui: ReactElement }) => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(catalogueQuery({ locale: I18N.DEFAULT_LOCALE }).queryKey, CATALOGUE)

  return renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <Suspense>{ui}</Suspense>
      </IntlProvider>
    ),
  })
}

afterEach(cleanup)

describe("the licence's names in the course copy", () => {
  it.each([
    ["en-US", "Courses included with Complete and Agency"],
    ["pl-PL", "Kursy w pakietach Komplet i Agencja"],
  ] as const)("names the tiers that include the courses in %s", (locale, name) => {
    renderIn({ locale, ui: <CourseUnlocks /> })

    expect(screen.getByRole("region", { name })).toBeVisible()
  })

  it.each([
    ["en-US", "Complete and Agency licences", "Complete"],
    ["pl-PL", "Licencje Komplet i Agencja", "Komplet"],
  ] as const)("names the licences that hold access and the tier on offer in %s", (locale, holders, offer) => {
    renderIn({ locale, ui: <Names /> })

    expect(screen.getByText(holders)).toBeVisible()
    expect(screen.getByText(offer, { exact: true })).toBeVisible()
  })

  it.each([
    ["en-US", "This lesson comes with Complete", "Get Complete"],
    ["pl-PL", "Ta lekcja jest w pakiecie Komplet", "Wybierz pakiet Komplet"],
  ] as const)("offers Complete on a locked paid lesson in %s", (locale, title, cta) => {
    renderIn({ locale, ui: <LockedLesson /> })

    expect(screen.getByRole("heading", { name: title })).toBeVisible()
    expect(screen.getByRole("link", { name: cta })).toHaveAttribute(
      "href",
      `${ROUTES.APP.LICENSE}?redirect=%2F&tier=${LICENSE_TIER.COMPLETE}`,
    )
  })
})
