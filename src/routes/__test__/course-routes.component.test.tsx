import { render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { COURSE_ACCESS_TEST_NAMES } from "~/src/modules/course/__test__/fixtures/course-access.messages"
import { courseLessons } from "~/src/modules/course/course.utils"
import { LESSON } from "~/src/modules/lesson/lesson.constants"

import { signedInUnlock, signedOutUnlock } from "~/src/routes/__test__/data/course-license-links"
import {
  COURSE_PATH,
  COVER_KEY,
  CUSTOMER_PAGE,
  GUEST_PAGE,
  LEARNER_PAGE,
  lesson,
  page,
  withOffer,
  withRedirect,
} from "~/src/routes/__test__/data/course-pages"
import { renderCourses } from "~/src/routes/__test__/fixtures/courses"

import { CataloguePending } from "~/src/presentation/components/custom/courses/catalogue-pending"
import { CoursePending } from "~/src/presentation/components/custom/courses/course-pending"
import { LessonPending } from "~/src/presentation/components/custom/courses/lesson-pending"

import meta from "~/messages/en-US/components.custom.lesson-meta.json"
import messages from "~/messages/en-US/pages.courses.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/hooks/courses/use-course-access-names"), () => ({ useCourseAccessNames: () => COURSE_ACCESS_TEST_NAMES }))

describe("course page", () => {
  it("starts a visitor on the free lesson, offers what unlocks the locked ones and opens the first chapter", async () => {
    const { user } = await renderCourses({ path: COURSE_PATH })

    expect(screen.getByRole("heading", { level: 1, name: "The walkthrough" })).toBeVisible()

    const panel = within(screen.getByRole("region", { name: "The walkthrough" }))

    expect(panel.getByText("3 of 4 lessons ready")).toBeVisible()
    expect(panel.getByRole("link", { name: messages.course.start })).toHaveAttribute("href", "/courses/the-walkthrough/boundaries")
    expect(panel.getByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toHaveAttribute(
      "href",
      signedOutUnlock(COURSE_PATH),
    )
    expect(screen.queryByText(/lessons completed/u)).toBeNull()

    const boundaries = screen.getByRole("link", { name: /Boundaries/u })

    expect(boundaries).toHaveTextContent("01")
    expect(boundaries).toHaveTextContent("2:05")
    expect(boundaries).toHaveTextContent(meta.access.preview)
    expect(screen.getByRole("link", { name: /Sessions/u })).toHaveTextContent(meta.access.account)
    expect(screen.queryByRole("link", { name: /Coverage/u })).toBeNull()

    await user.click(screen.getByRole("button", { name: /^Product/u }))

    const coverage = screen.getByRole("link", { name: /Coverage/u })

    expect(coverage).toHaveTextContent("04")
    expect(coverage).not.toHaveTextContent(/\d:\d\d/u)
    expect(coverage).toHaveTextContent(meta.coming)
    expect(coverage).toHaveAccessibleName(new RegExp(withOffer(meta.locked.paid), "u"))
    expect(screen.queryByText(messages.course.recording)).toBeNull()
  })

  it("numbers the chapters, and the lessons across them, with two digits", async () => {
    const { user } = await renderCourses({ path: COURSE_PATH })
    await user.click(screen.getByRole("button", { name: /^Product/u }))

    expect(screen.getByRole("button", { name: /^Product/u })).toHaveTextContent(/^02/u)
    expect(screen.getByRole("link", { name: /Boundaries/u })).toHaveTextContent(/^01/u)
    expect(screen.getByRole("link", { name: /Coverage/u })).toHaveTextContent(/^04/u)
  })

  it("keeps a locked lesson's title as bright as an open one and announces the lock in place of its tag", async () => {
    const { user } = await renderCourses({ path: COURSE_PATH })
    await user.click(screen.getByRole("button", { name: /^Product/u }))

    const coverage = screen.getByRole("link", { name: /Coverage/u })

    expect(within(coverage).getByText("Coverage")).toHaveClass("font-medium", "text-foreground")
    expect(within(coverage).getByText(withOffer(meta.access.paid))).toHaveAttribute("aria-hidden", "true")
    expect(within(screen.getByRole("link", { name: /Boundaries/u })).getByText("Boundaries")).toHaveClass("font-medium", "text-foreground")
  })

  it("lets a guest who already holds the offer sign in from the panel and come back to the course", async () => {
    await renderCourses({ path: COURSE_PATH })

    const panel = within(screen.getByRole("region", { name: "The walkthrough" }))

    expect(panel.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      withRedirect({ page: ROUTES.AUTH.SIGN_IN, path: COURSE_PATH }),
    )
  })

  it("shows a learner's progress, per chapter too, and continues where they stopped", async () => {
    await renderCourses({ account: {}, data: LEARNER_PAGE, path: COURSE_PATH })

    expect(screen.getByRole("progressbar", { name: nameMatching("1 of 4 lessons completed") })).toHaveAttribute("aria-valuenow", "1")
    expect(screen.getByRole("button", { name: /^Foundations/u })).toHaveTextContent("1/2")
    expect(screen.getByRole("link", { name: "Continue with Sessions" })).toHaveAttribute("href", "/courses/the-walkthrough/sessions")
    expect(screen.getByRole("link", { name: /Boundaries/u })).toHaveTextContent(messages.lesson.completed)
    expect(screen.getByText(messages.course.panel.access)).toBeVisible()
    expect(screen.queryByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toBeNull()
  })

  it("sends a signed-in customer where an area grants course access", async () => {
    await renderCourses({ account: {}, data: CUSTOMER_PAGE, path: COURSE_PATH })

    const panel = within(screen.getByRole("region", { name: "The walkthrough" }))

    expect(panel.getByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toHaveAttribute(
      "href",
      signedInUnlock(COURSE_PATH),
    )
    expect(panel.queryByRole("link", { name: "Sign in" })).toBeNull()
  })

  it("asks a holder who has not confirmed their email to confirm it instead of offering what they hold", async () => {
    await renderCourses({
      account: {},
      data: { ...CUSTOMER_PAGE, viewer: { mustConfirmEmail: true, signedIn: true } },
      path: COURSE_PATH,
    })

    const panel = within(screen.getByRole("region", { name: "The walkthrough" }))

    expect(panel.getByRole("link", { name: messages.lesson.locked.confirm.title })).toHaveAttribute(
      "href",
      withRedirect({ page: ROUTES.AUTH.VERIFY_EMAIL, path: COURSE_PATH }),
    )
    expect(panel.queryByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toBeNull()
    expect(panel.queryByText(messages.course.panel.access)).toBeNull()
  })
})

describe("course page of a course that is being recorded or locked", () => {
  const recording = page({
    lessons: [
      lesson({ overrides: { access: LESSON.ACCESS.PREVIEW, durationMs: null }, slug: "boundaries", title: "Boundaries" }),
      lesson({ overrides: { durationMs: null, locked: true }, slug: "billing", title: "Billing" }),
    ],
    viewer: { mustConfirmEmail: false, signedIn: false },
  })

  it("says a course is being recorded and offers no start link while no lesson plays", async () => {
    await renderCourses({ data: recording, path: COURSE_PATH })

    expect(screen.getByText(messages.course.recording)).toBeVisible()
    expect(screen.queryByRole("link", { name: messages.course.start })).toBeNull()
    expect(screen.getAllByText(meta.coming)).toHaveLength(2)
    expect(screen.getByRole("link", { name: /Boundaries/u }).querySelector("[data-slot=lesson-recording]")).not.toBeNull()
    expect(screen.getByRole("button", { name: /^Foundations/u })).toHaveTextContent(messages.catalogue.recordingNow)
  })

  it("counts no free lesson, tags no free preview and offers nothing to buy while every lesson is being recorded", async () => {
    await renderCourses({ data: recording, path: COURSE_PATH })

    expect(screen.queryByText(meta.access.preview)).toBeNull()
    expect(screen.getByRole("link", { name: /Billing/u })).toHaveTextContent(withOffer(meta.access.paid))
    expect(screen.queryByText(/free lesson/u)).toBeNull()
    expect(screen.queryByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toBeNull()
  })

  it("starts a learner on the first lesson that plays", async () => {
    const partly = page({
      lessons: [
        lesson({ overrides: { access: LESSON.ACCESS.PREVIEW, durationMs: null }, slug: "boundaries", title: "Boundaries" }),
        lesson({ overrides: { access: LESSON.ACCESS.ACCOUNT }, slug: "sessions", title: "Sessions" }),
      ],
      viewer: { mustConfirmEmail: false, signedIn: true },
    })
    await renderCourses({ account: {}, data: partly, path: COURSE_PATH })

    expect(screen.getByRole("link", { name: messages.course.start })).toHaveAttribute("href", "/courses/the-walkthrough/sessions")
    expect(screen.queryByText(messages.course.recording)).toBeNull()
    expect(screen.getByRole("button", { name: /^Foundations/u })).toHaveTextContent("1 of 2 lessons ready")
  })

  it("offers only what unlocks a course whose lessons are all locked", async () => {
    const locked = page({
      lessons: [lesson({ overrides: { locked: true }, slug: "billing", title: "Billing" })],
      viewer: { mustConfirmEmail: false, signedIn: false },
    })
    await renderCourses({ data: locked, path: COURSE_PATH })

    expect(screen.queryByRole("link", { name: messages.course.start })).toBeNull()
    expect(screen.getByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toBeVisible()
  })
})

describe("course page panel and lists", () => {
  it("offers no action on a course with no lesson to watch or buy", async () => {
    const empty = { ...GUEST_PAGE, chapters: [] }
    await renderCourses({ data: empty, path: COURSE_PATH })

    const panel = within(screen.getByRole("region", { name: "The walkthrough" }))

    expect(panel.queryByRole("link")).toBeNull()
    expect(panel.getByText("0 lessons")).toBeVisible()
  })

  it("introduces the course with its cover, level, size, outcomes, prerequisites and what it includes", async () => {
    const lessons = [
      lesson({ overrides: { access: LESSON.ACCESS.PREVIEW, captioned: true }, slug: "boundaries", title: "Boundaries" }),
      ...courseLessons(GUEST_PAGE).slice(1),
    ]
    const data = {
      ...GUEST_PAGE,
      chapters: [
        { id: "chapter-one", lessons, summary: "Foundations in short.", title: "Foundations" },
        { id: "chapter-two", lessons: [], summary: "", title: "Later" },
      ],
      course: {
        ...GUEST_PAGE.course,
        cover: COVER_KEY,
        materials: 3,
        outcomes: ["Ship it"],
        prerequisites: ["Know React", "Laptop"],
      },
    }
    await renderCourses({ data, path: COURSE_PATH })

    expect(screen.getByText("Foundations in short.")).toBeVisible()
    expect(screen.getByRole("img", { name: "The walkthrough" })).toHaveAttribute("loading", "lazy")
    expect(document.querySelector("[data-slot=course-cover][aria-hidden=true]")).toHaveAttribute("fetchpriority", "high")
    expect(document.querySelector("[data-slot=course-cover][aria-hidden=true]")).toHaveAttribute("alt", "The walkthrough")
    expect(screen.getAllByText("3 of 4 lessons ready")).toHaveLength(3)

    const outcomes = screen.getByRole("heading", { level: 2, name: messages.course.outcomes }).nextElementSibling

    expect(outcomes).toHaveTextContent("Ship it")

    const prerequisites = screen.getByRole("heading", { level: 2, name: messages.course.prerequisites }).nextElementSibling

    expect(prerequisites?.querySelectorAll("li")).toHaveLength(2)

    const includes = screen.getByRole("list", { name: messages.course.includes.title })
    const expected = ["4 lessons", "7 min of video", "1 free lesson", "3 downloads and links", messages.course.includes.captions]

    expect(includes).toHaveTextContent([...expected, messages.course.includes.progress, `Level: ${messages.levels.beginner}`].join(""))
  })

  it("leaves out what a course does not have and the chapter heading of a course with one chapter", async () => {
    const lessons = ["Boundaries", "Sessions", "Billing", "Coverage"].map((title) =>
      lesson({ overrides: { durationMs: null }, slug: title.toLowerCase(), title }),
    )
    const single = { ...GUEST_PAGE, chapters: [{ id: "only", lessons, summary: "Everything.", title: "Agents" }] }
    await renderCourses({ data: single, path: COURSE_PATH })

    expect(screen.queryByRole("heading", { name: messages.course.outcomes })).toBeNull()
    expect(screen.queryByRole("heading", { name: messages.course.prerequisites })).toBeNull()
    expect(screen.getByRole("region", { name: messages.course.curriculum }).querySelector("h3")).toBeNull()
    expect(screen.queryByText("Everything.")).toBeNull()
    expect(screen.getByRole("link", { name: /Coverage/u })).toHaveTextContent("04")

    const includes = within(screen.getByRole("list", { name: messages.course.includes.title }))

    expect(includes.getAllByRole("listitem")).toHaveLength(4)
  })
})

describe("course skeletons", () => {
  it.each([
    { name: "catalogue", skeleton: <CataloguePending /> },
    { name: "course", skeleton: <CoursePending /> },
    { name: "lesson", skeleton: <LessonPending /> },
  ])("marks the $name skeleton as busy", ({ skeleton }) => {
    const { container } = render(skeleton)

    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
  })
})
