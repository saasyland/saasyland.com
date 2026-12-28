import { screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { getNavigationLabel, matchableText, nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"
import { COURSE_ACCESS_TEST_NAMES } from "~/src/modules/course/__test__/fixtures/course-access.messages"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"

import { signedInUnlock, signedOutUnlock } from "~/src/routes/__test__/data/course-license-links"
import { CATALOGUE, TUTORIAL_ROW, WALKTHROUGH_ROW, withOffer, withRedirect } from "~/src/routes/__test__/data/course-pages"
import { renderCourses } from "~/src/routes/__test__/fixtures/courses"

import { getHeaderHref } from "~/src/lib/testing/lib/navigation"
import { present } from "~/src/lib/testing/lib/present"

import messages from "~/messages/en-US/pages.courses.json"
import plNavigationMessages from "~/messages/pl-PL/components.custom.navigation.json"
import plCoursesNavigationMessages from "~/messages/pl-PL/navigation.courses.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/hooks/courses/use-course-access-names"), () => ({ useCourseAccessNames: () => COURSE_ACCESS_TEST_NAMES }))

const CUSTOMER = { ...CATALOGUE.viewer, signedIn: true }

const unlockBand = () => {
  const heading = screen.getByRole("heading", { level: 2, name: withOffer(messages.course.unlock.title) })

  return within(present(heading.closest("aside")))
}

describe("course catalogue", () => {
  it("features the first course and lists the others with their state, size and free lessons", async () => {
    await renderCourses({ path: ROUTES.COURSES.INDEX })

    const featured = screen.getByRole("link", { name: /The walkthrough/u })

    expect(featured).toHaveAttribute("href", "/courses/the-walkthrough")
    expect(within(featured).getByText(messages.kinds.course)).toBeVisible()
    expect(within(featured).getByText(messages.levels.beginner)).toBeVisible()
    expect(within(featured).getByText("3 of 4 lessons ready")).toBeVisible()
    expect(within(featured).queryByText("4 lessons")).toBeNull()
    expect(within(featured).getByText("7 min")).toBeVisible()
    expect(within(featured).getByText("1 free lesson")).toBeVisible()
    expect(within(featured).queryByRole("progressbar")).toBeNull()
    expect(featured.querySelector("[data-slot=course-cover]")).toHaveAttribute("aria-hidden", "true")
    expect(featured.querySelector("img")).toBeNull()
  })

  it("shows a course being recorded with its cover and offers what unlocks the paid lessons", async () => {
    await renderCourses({ path: ROUTES.COURSES.INDEX })

    const tutorial = screen.getByRole("link", { name: /One-off tutorial/u })

    expect(tutorial).toHaveTextContent(`${messages.kinds.tutorial}${messages.levels.advanced}`)
    expect(tutorial).toHaveTextContent(`${messages.catalogue.recordingNow}0 lessons`)
    expect(tutorial).not.toHaveTextContent("min")
    expect(tutorial.querySelector("img")).toHaveAttribute("alt", "One-off tutorial")
    expect(tutorial.querySelector("img")).toHaveAttribute("aria-hidden", "true")
    expect(tutorial.querySelector("img")).toHaveAttribute("loading", "lazy")

    const band = unlockBand()

    expect(band.getByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toHaveAttribute(
      "href",
      signedOutUnlock(ROUTES.COURSES.INDEX),
    )
    expect(band.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      withRedirect({ page: ROUTES.AUTH.SIGN_IN, path: ROUTES.COURSES.INDEX }),
    )
  })

  it("offers a signed-in customer what unlocks the paid lessons", async () => {
    await renderCourses({ account: {}, catalogue: { ...CATALOGUE, viewer: CUSTOMER }, path: ROUTES.COURSES.INDEX })
    const band = unlockBand()

    expect(band.getByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toHaveAttribute(
      "href",
      signedInUnlock(ROUTES.COURSES.INDEX),
    )
    expect(band.queryByRole("link", { name: "Sign in" })).toBeNull()
  })

  it("offers nothing to buy to a holder who has not confirmed their email", async () => {
    await renderCourses({
      account: { emailVerified: false },
      catalogue: { ...CATALOGUE, viewer: { ...CUSTOMER, mustConfirmEmail: true } },
      path: ROUTES.COURSES.INDEX,
    })

    expect(screen.getByRole("link", { name: /The walkthrough/u })).toBeVisible()
    expect(screen.queryByRole("heading", { level: 2, name: withOffer(messages.course.unlock.title) })).toBeNull()
  })

  it("shows a learner's progress and offers nothing to buy to someone who can open every lesson", async () => {
    const courses = [TUTORIAL_ROW, { ...WALKTHROUGH_ROW, completed: 2 }]
    await renderCourses({ account: {}, catalogue: { courses, viewer: { ...CUSTOMER, unlocked: true } }, path: ROUTES.COURSES.INDEX })

    expect(screen.getByRole("progressbar", { name: nameMatching("2 of 4 completed") })).toHaveAttribute("aria-valuenow", "2")
    expect(screen.getByRole("link", { name: /One-off tutorial/u }).querySelector("img")).toHaveAttribute("fetchpriority", "high")
    expect(screen.queryByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toBeNull()
  })

  it("says the first courses are being recorded and points to the build log when nothing is published", async () => {
    await renderCourses({
      catalogue: { ...CATALOGUE, courses: [] },
      path: ROUTES.COURSES.INDEX,
    })

    expect(screen.getByRole("heading", { level: 2, name: messages.catalogue.empty.title })).toBeVisible()
    expect(
      screen.getByText(matchableText({ message: messages.catalogue.empty.body, values: { sending: NEWSLETTER_ISSUE.SENDING } })),
    ).toBeVisible()
    expect(screen.queryByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toBeNull()
  })

  it("keeps the courses link current in the localized navigation", async () => {
    await renderCourses({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: ROUTES.COURSES.INDEX })

    const nav = within(screen.getByRole("navigation", { name: plNavigationMessages.ariaLabel }))
    const pageLabel = getNavigationLabel(I18N.SUPPORTED_LOCALE.PL_PL)

    expect(nav.getByRole("link", { current: "page" })).toHaveAccessibleName(plCoursesNavigationMessages.header.courses)

    const headerHref = getHeaderHref(I18N.SUPPORTED_LOCALE.PL_PL)
    for (const entry of SITE_NAVIGATION.HEADER) {
      expect(nav.getByRole("link", { name: pageLabel(entry) })).toHaveAttribute("href", headerHref(entry))
    }

    expect(nav.getByRole("link", { name: plNavigationMessages.getStarted })).toHaveAttribute("href", "/pl-PL#pricing")
  })
})
