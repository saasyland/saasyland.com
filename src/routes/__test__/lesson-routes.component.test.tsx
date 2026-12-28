import { act, screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import { COURSE_ACCESS_TEST_NAMES } from "~/src/modules/course/__test__/fixtures/course-access.messages"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { saveLessonProgressMutation } from "~/src/modules/lesson-progress/use-cases/save-lesson-progress"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lessonQuery } from "~/src/modules/lesson/use-cases/get-lesson"
import { LICENSE } from "~/src/modules/license/license.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"

import { signedInUnlock, signedOutUnlock } from "~/src/routes/__test__/data/course-license-links"
import {
  COURSE_PATH,
  COURSE_SLUG,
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

import { present } from "~/src/lib/testing/lib/present"

import meta from "~/messages/en-US/components.custom.lesson-meta.json"
import messages from "~/messages/en-US/pages.courses.json"
import licenseMessages from "~/messages/en-US/pages.courses.license.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/hooks/courses/use-course-access-names"), () => ({ useCourseAccessNames: () => COURSE_ACCESS_TEST_NAMES }))
vi.mock(import("~/src/presentation/components/custom/courses/recording-player"), () => ({
  RecordingPlayer: () => <div data-testid="video-player" />,
}))

describe("lesson page", () => {
  it("offers nothing to complete on a lesson that is being recorded", async () => {
    await renderCourses({ account: {}, data: LEARNER_PAGE, path: `${COURSE_PATH}/coverage` })

    expect(screen.getByText(messages.lesson.noVideo)).toBeVisible()
    expect(screen.getByRole("heading", { level: 1 }).nextElementSibling).toHaveTextContent(meta.coming)
    expect(screen.queryByRole("button", { name: messages.lesson.markComplete })).toBeNull()

    const neighbours = within(screen.getByRole("navigation", { name: messages.lesson.neighbours }))

    expect(neighbours.getByRole("link", { name: /Billing/u })).toHaveTextContent(messages.lesson.previous)
  })

  it.each([
    {
      cta: messages.lesson.locked.account.cta,
      data: GUEST_PAGE,
      href: withRedirect({ page: ROUTES.AUTH.SIGN_UP, path: `${COURSE_PATH}/sessions` }),
      slug: "sessions",
    },
    {
      cta: withOffer(messages.lesson.locked.paid.cta),
      data: GUEST_PAGE,
      href: signedOutUnlock(`${COURSE_PATH}/billing`),
      slug: "billing",
    },
    {
      account: {},
      cta: withOffer(messages.lesson.locked.paid.cta),
      data: CUSTOMER_PAGE,
      href: signedInUnlock(`${COURSE_PATH}/billing`),
      slug: "billing",
    },
  ])("locks $slug and links to $href", async ({ cta, href, slug, ...options }) => {
    await renderCourses({ ...options, path: `${COURSE_PATH}/${slug}` })

    expect(screen.queryByTestId("video-player")).toBeNull()
    expect(screen.queryByRole("button", { name: messages.lesson.markComplete })).toBeNull()
    expect(screen.getByRole("link", { name: cta })).toHaveAttribute("href", href)
  })
})

describe("lesson locks", () => {
  it("invites a guest to create a free account, and lets someone with an account sign in instead", async () => {
    await renderCourses({ data: GUEST_PAGE, path: `${COURSE_PATH}/sessions` })

    const lock = within(present(screen.getByRole("heading", { name: messages.lesson.locked.account.title }).parentElement))

    expect(lock.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      withRedirect({ page: ROUTES.AUTH.SIGN_IN, path: `${COURSE_PATH}/sessions` }),
    )
  })

  it("prices the offer on a paid lock, and lets a guest who has it sign in instead", async () => {
    await renderCourses({ data: GUEST_PAGE, path: `${COURSE_PATH}/billing` })

    const { offer } = COURSE_ACCESS_TEST_NAMES
    const price = screen.getByText(
      matchableText({ message: licenseMessages.price, values: { offer, price: `$${PRICING.TIER_PRICES[LICENSE.OFFERED_COURSE_TIER]}` } }),
    )

    expect(price).toBeVisible()
    expect(within(present(price.parentElement)).getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      withRedirect({ page: ROUTES.AUTH.SIGN_IN, path: `${COURSE_PATH}/billing` }),
    )
  })

  it("asks a holder who has not confirmed their email to confirm it, and resends the link to their address", async () => {
    const resend = vi.spyOn(sendVerificationEmailMutation, "mutationFn").mockResolvedValue({ sent: true })
    const { queryClient, user } = await renderCourses({
      account: { emailVerified: false },
      data: { ...CUSTOMER_PAGE, viewer: { mustConfirmEmail: true, signedIn: true } },
      path: `${COURSE_PATH}/billing`,
    })
    const confirmed = createAuthSessionFixture()
    const { email } = confirmed.user

    expect(screen.getByRole("heading", { name: messages.lesson.locked.confirm.title })).toBeVisible()
    expect(screen.getByText(email, { selector: "strong" })).toBeVisible()
    expect(screen.queryByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toBeNull()
    expect(screen.getByRole("link", { name: messages.lesson.locked.confirm.change })).toHaveAttribute(
      "href",
      withRedirect({ page: ROUTES.AUTH.VERIFY_EMAIL, path: `${COURSE_PATH}/billing` }),
    )

    await user.click(screen.getByRole("button", { name: messages.lesson.locked.confirm.resend }))

    await waitFor(() => {
      expect(resend).toHaveBeenCalledWith({ callbackURL: ROUTES.AUTH.CALLBACK, email }, expect.anything())
    })

    const { queryKey } = lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug: "billing", locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(queryClient.getQueryState(queryKey)).toHaveProperty("isInvalidated", false)

    act(() => {
      queryClient.setQueryData(getCurrentSessionQuery.queryKey, confirmed)
    })

    await waitFor(() => {
      expect(queryClient.getQueryState(queryKey)).toHaveProperty("isInvalidated", true)
    })
  })
})

describe("lesson page details and contents", () => {
  it("describes the lesson, lists its key moments and links both", async () => {
    await renderCourses({
      details: {
        boundaries: {
          captionLocales: [I18N.SUPPORTED_LOCALE.EN_US],
          description: "Start here.\n\nThen `src/modules`.",
          keyMoments: [{ label: "The folder", seconds: 75 }],
        },
      },
      path: `${COURSE_PATH}/boundaries`,
    })

    expect(screen.getByText("Start here.")).toBeVisible()
    expect(screen.getByText("src/modules", { selector: "code" })).toBeVisible()

    const moments = within(screen.getByRole("region", { name: messages.lesson.keyMoments }))

    expect(moments.getByRole("button", { name: "1:15 The folder" })).toBeVisible()
    expect(screen.getByRole("link", { name: `${messages.lesson.upNext} Sessions` })).toHaveAttribute(
      "href",
      "/courses/the-walkthrough/sessions",
    )

    const toc = within(screen.getByRole("navigation", { name: messages.lesson.onThisPage }))

    expect(toc.getByRole("link", { name: messages.lesson.about })).toHaveAttribute("href", "#lesson-description")
    expect(toc.getByRole("link", { name: messages.lesson.keyMoments })).toHaveAttribute("href", "#lesson-key-moments")
    expect(screen.queryByRole("region", { name: messages.lesson.transcript })).toBeNull()
  })

  it("lists the key moments of a locked lesson, which cannot be sought", async () => {
    await renderCourses({
      details: { billing: { captionLocales: [I18N.SUPPORTED_LOCALE.EN_US], keyMoments: [{ label: "Webhooks", seconds: 3725 }] } },
      path: `${COURSE_PATH}/billing`,
    })
    const locked = within(screen.getByRole("region", { name: messages.lesson.keyMoments }))

    expect(locked.getByText("1:02:05")).toBeVisible()
    expect(locked.queryByRole("button")).toBeNull()
    expect(screen.queryByRole("region", { name: messages.lesson.transcript })).toBeNull()
  })

  it("opens the course contents in a sheet on small screens and closes it on the next lesson", async () => {
    const { user } = await renderCourses({ path: `${COURSE_PATH}/boundaries` })

    const sidebar = within(screen.getByRole("navigation", { name: messages.lesson.contents }))

    expect(sidebar.getByRole("link", { name: /Boundaries/u })).toHaveAttribute("aria-current", "page")
    expect(sidebar.getByRole("link", { name: "The walkthrough" })).toHaveAttribute("href", "/courses/the-walkthrough")
    expect(sidebar.queryByText(/lessons completed/u)).toBeNull()

    await user.click(screen.getByRole("button", { name: messages.lesson.contents }))
    const sheet = within(await screen.findByRole("dialog", { name: messages.lesson.contents }))
    await user.click(sheet.getByRole("link", { name: /Sessions/u }))

    await expect(screen.findByRole("heading", { level: 1, name: "Sessions" })).resolves.toBeVisible()

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("hides and shows the course contents beside the lesson", async () => {
    const { user } = await renderCourses({ account: {}, data: LEARNER_PAGE, path: `${COURSE_PATH}/sessions` })

    const toggle = screen.getByRole("button", { name: messages.lesson.hideContents })

    expect(toggle).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText("1 of 4 lessons completed")).toBeVisible()
    expect(screen.getByRole("button", { name: /^Foundations/u })).toHaveAttribute("aria-expanded", "true")

    await user.click(toggle)

    expect(screen.getByRole("button", { name: messages.lesson.showContents })).toHaveAttribute("aria-expanded", "false")
    expect(document.querySelector("#lesson-sidebar")).toHaveClass("lg:hidden")
  })
})

describe("lesson page while recording, and its materials", () => {
  it("shows a text lesson without a stage or a player, and lets a learner complete it", async () => {
    const text = page({
      lessons: [
        lesson({
          overrides: { access: LESSON.ACCESS.PREVIEW, durationMs: null, format: LESSON.FORMAT.TEXT, recording: false },
          slug: "glossary",
          title: "Glossary",
        }),
      ],
      viewer: { mustConfirmEmail: false, signedIn: true },
    })
    const save = vi
      .spyOn(saveLessonProgressMutation, "mutationFn")
      .mockImplementation(({ completed, lessonId }) => Promise.resolve({ completed, lessonId }))
    const { user } = await renderCourses({ account: {}, data: text, path: `${COURSE_PATH}/glossary` })

    expect(screen.queryByText(messages.lesson.noVideo)).toBeNull()
    expect(screen.queryByTestId("video-player")).toBeNull()
    expect(screen.getByRole("heading", { level: 1 }).nextElementSibling).toHaveTextContent(meta.text)

    await user.click(screen.getByRole("button", { name: messages.lesson.markComplete }))

    await waitFor(() => {
      expect(save).toHaveBeenCalledWith({ completed: true, lessonId: "lesson-glossary", positionMs: 0 }, expect.anything())
    })
  })

  it("locks a paid text lesson behind its offer", async () => {
    await renderCourses({
      data: page({
        lessons: [
          lesson({
            overrides: { durationMs: null, format: LESSON.FORMAT.TEXT, locked: true, recording: false },
            slug: "glossary",
            title: "Glossary",
          }),
        ],
        viewer: { mustConfirmEmail: false, signedIn: false },
      }),
      path: `${COURSE_PATH}/glossary`,
    })

    expect(screen.queryByText(messages.lesson.noVideo)).toBeNull()
    expect(screen.getByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toBeVisible()
  })

  it("shows a lesson without a video as being recorded, never plays it and loads the cover behind it first", async () => {
    const recording = page({
      lessons: [lesson({ overrides: { access: LESSON.ACCESS.PREVIEW, durationMs: null }, slug: "boundaries", title: "Boundaries" })],
      viewer: { mustConfirmEmail: false, signedIn: false },
    })
    await renderCourses({
      data: { ...recording, course: { ...recording.course, cover: COVER_KEY } },
      path: `${COURSE_PATH}/boundaries`,
    })

    expect(screen.getByText(messages.lesson.noVideo)).toBeVisible()
    expect(screen.queryByTestId("video-player")).toBeNull()

    const backdrop = document.querySelector("[data-slot=course-cover]")

    expect(backdrop).toHaveAttribute("loading", "eager")
    expect(backdrop).toHaveAttribute("fetchpriority", "high")
  })

  it("says a locked lesson is being recorded instead of selling it", async () => {
    await renderCourses({ path: `${COURSE_PATH}/coverage` })

    expect(screen.getByText(messages.lesson.noVideo)).toBeVisible()
    expect(screen.queryByRole("link", { name: withOffer(messages.lesson.locked.paid.cta) })).toBeNull()
  })

  it("lists the materials with their downloads and links for a lesson the viewer may open", async () => {
    await renderCourses({
      details: {
        boundaries: {
          attachments: [
            {
              contentType: LESSON_ATTACHMENT.FILE_TYPES.pdf,
              fileName: "slides.pdf",
              href: "/media/downloads/a.b/attachment/slides.pdf",
              id: "file",
              kind: LESSON_ATTACHMENT.KIND.FILE,
              sizeBytes: 2_500_000,
              title: "Slides",
            },
            { href: "/docs/features/courses", id: "link", kind: LESSON_ATTACHMENT.KIND.LINK, title: "Course docs" },
          ],
        },
      },
      path: `${COURSE_PATH}/boundaries`,
    })
    const list = within(screen.getByRole("region", { name: messages.lesson.materials.title }))

    expect(list.getByRole("link", { name: "Slides" })).toHaveAttribute("href", "/media/downloads/a.b/attachment/slides.pdf")
    expect(list.getByRole("link", { name: "Slides" })).toHaveAttribute("download", "slides.pdf")
    expect(list.getByText("2.5 MB")).toBeVisible()
    expect(list.getByRole("link", { name: "Course docs" })).toHaveAttribute("href", "/docs/features/courses")
  })

  it("names the materials of a locked lesson without their links", async () => {
    await renderCourses({
      details: {
        billing: { attachments: [{ href: undefined, id: "locked", kind: LESSON_ATTACHMENT.KIND.LINK, title: "Pricing sheet" }] },
      },
      path: `${COURSE_PATH}/billing`,
    })
    const locked = within(screen.getByRole("region", { name: messages.lesson.materials.title }))

    expect(locked.getByText("Pricing sheet")).toBeVisible()
    expect(locked.queryByRole("link")).toBeNull()
    expect(locked.getByText(messages.lesson.materials.locked)).toBeInTheDocument()
  })
})
