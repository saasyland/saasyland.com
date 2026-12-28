import { type JSX, type ReactElement, Suspense } from "react"

import { QueryClient } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import { COURSE } from "~/src/modules/course/course.constants"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { LICENSE } from "~/src/modules/license/license.constants"

import { CUSTOMER_PAGE, lessonPageOf } from "~/src/routes/__test__/data/course-pages"

import { useCourseAccessNames } from "~/src/hooks/courses/use-course-access-names"
import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { renderWithRouter } from "~/src/lib/testing/render/render"

import { CourseUnlocks } from "~/src/presentation/components/custom/app/license/course-unlocks"
import { LockedLesson } from "~/src/presentation/components/custom/courses/locked-lesson"

import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/hooks/courses/use-lesson-page"), { spy: true })

const COMPLETE_PRICE = PRICING.TIER_PRICES[LICENSE.TIER.COMPLETE]

const CATALOGUE = {
  courses: [
    {
      completed: 0,
      cover: null,
      durationMs: 0,
      icon: COURSE.ICON.BOOK_OPEN,
      id: "walkthrough",
      kind: COURSE.KIND.COURSE,
      lessons: 4,
      level: COURSE.LEVEL.BEGINNER,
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

const renderIn = ({ locale, ui }: { readonly locale: I18n["locale"]; readonly ui: ReactElement }) => {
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

describe("the licence's names in the course copy", () => {
  it.each([
    [I18N.SUPPORTED_LOCALE.EN_US, "Courses included with Complete and Agency"],
    [I18N.SUPPORTED_LOCALE.PL_PL, "Kursy w pakietach Komplet i Agencja"],
  ] as const)("names the tiers that include the courses in %s", (locale, name) => {
    renderIn({ locale, ui: <CourseUnlocks /> })

    expect(screen.getByRole("region", { name })).toBeVisible()
  })

  it.each([
    [I18N.SUPPORTED_LOCALE.EN_US, "Complete and Agency licences", "Complete"],
    [I18N.SUPPORTED_LOCALE.PL_PL, "Licencje Komplet i Agencja", "Komplet"],
  ] as const)("names the licences that hold access and the tier on offer in %s", (locale, holders, offer) => {
    renderIn({ locale, ui: <Names /> })

    expect(screen.getByText(holders)).toBeVisible()
    expect(screen.getByText(offer, { exact: true })).toBeVisible()
  })

  it.each([
    { cta: "Get Complete", locale: I18N.SUPPORTED_LOCALE.EN_US, price: `$${COMPLETE_PRICE}`, title: "This lesson comes with Complete" },
    {
      cta: "Wybierz pakiet Komplet",
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      price: `${COMPLETE_PRICE} USD`,
      title: "Ta lekcja jest w pakiecie Komplet",
    },
  ] as const)("offers Complete on a locked paid lesson in $locale", ({ cta, locale, price, title }) => {
    vi.mocked(useLessonPage).mockReturnValue(lessonPageOf({ slug: "billing", source: CUSTOMER_PAGE }))
    renderIn({ locale, ui: <LockedLesson /> })

    expect(screen.getByRole("heading", { name: title })).toBeVisible()
    expect(screen.getByRole("link", { name: cta })).toHaveAttribute(
      "href",
      `${ROUTES.APP.LICENSE}?redirect=%2F&tier=${LICENSE.TIER.COMPLETE}`,
    )
    expect(screen.getByText(price, { exact: false })).toBeVisible()
  })
})
