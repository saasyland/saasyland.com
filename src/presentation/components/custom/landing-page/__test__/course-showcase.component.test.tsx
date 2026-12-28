import { getRequest } from "@tanstack/react-start/server"
import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { formattedText, getTestMessages, nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSE_ACCESS_TEST_NAMES } from "~/src/modules/course/__test__/fixtures/course-access.messages"
import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { LESSON } from "~/src/modules/lesson/lesson.constants"

import { reportIntersection } from "~/src/lib/testing/lib/intersection-observer"
import { present } from "~/src/lib/testing/lib/present"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { CourseShowcase } from "~/src/presentation/components/custom/landing-page/course-showcase"

import facts from "~/messages/en-US/components.custom.course-facts.json"
import meta from "~/messages/en-US/components.custom.lesson-meta.json"
import copy from "~/messages/en-US/pages.landing.studio.masterclass.json"
import { ROUTES } from "~/src/routes"

type ShowcaseCourse = Course["showcase"][number]

const withOffer = (message: string): string => formattedText({ message, values: { offer: COURSE_ACCESS_TEST_NAMES.offer } })

const loadShowcase = vi.hoisted(() => vi.fn<() => Promise<Course["showcase"]>>())

vi.mock(import("~/src/hooks/courses/use-course-access-names"), () => ({ useCourseAccessNames: () => COURSE_ACCESS_TEST_NAMES }))

vi.mock(import("~/src/modules/course/use-cases/get-course-showcase"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    courseShowcaseQuery: (input: Course["localeInput"]) => ({ ...actual.courseShowcaseQuery(input), queryFn: loadShowcase }),
  }
})

const approach = (): void => {
  reportIntersection({ isIntersecting: true, target: screen.getByRole("article") })
}

const COVER_KEY = "covers/0195a2b4-6c8d-7e9f-8a0b-00000000c0c0/0195a2b4-6c8d-7e9f-8a0b-0000000c0ve1.webp"

const WALKTHROUGH: ShowcaseCourse = {
  cover: COVER_KEY,
  durationMs: 1_500_000,
  icon: COURSE.ICON.MAP,
  id: "walkthrough",
  kind: COURSE.KIND.COURSE,
  lessonCount: 8,
  lessons: [
    {
      access: LESSON.ACCESS.PREVIEW,
      durationMs: 125_000,
      format: LESSON.FORMAT.VIDEO,
      locked: false,
      recording: false,
      slug: "boundaries",
      title: "Lesson boundaries",
    },
    {
      access: LESSON.ACCESS.ACCOUNT,
      durationMs: 125_000,
      format: LESSON.FORMAT.VIDEO,
      locked: true,
      recording: false,
      slug: "sessions",
      title: "Sessions",
    },
    {
      access: LESSON.ACCESS.PAID,
      durationMs: null,
      format: LESSON.FORMAT.VIDEO,
      locked: true,
      recording: true,
      slug: "billing",
      title: "Billing",
    },
  ],
  level: COURSE.LEVEL.BEGINNER,
  previewCount: 1,
  recordedCount: 6,
  slug: "code-walkthrough",
  title: "The walkthrough",
}

const TUTORIAL: ShowcaseCourse = {
  cover: null,
  durationMs: 0,
  icon: COURSE.ICON.BOOK_OPEN,
  id: "tutorial",
  kind: COURSE.KIND.TUTORIAL,
  lessonCount: 0,
  lessons: [],
  level: COURSE.LEVEL.ADVANCED,
  previewCount: 0,
  recordedCount: 0,
  slug: "one-off",
  title: "One-off tutorial",
}

const UNRECORDED: ShowcaseCourse = {
  cover: null,
  durationMs: 0,
  icon: COURSE.ICON.ROCKET,
  id: "project",
  kind: COURSE.KIND.PROJECT,
  lessonCount: 2,
  lessons: [
    {
      access: LESSON.ACCESS.PREVIEW,
      durationMs: null,
      format: LESSON.FORMAT.VIDEO,
      locked: false,
      recording: true,
      slug: "intro",
      title: "Intro",
    },
    {
      access: LESSON.ACCESS.PAID,
      durationMs: 540_000,
      format: LESSON.FORMAT.VIDEO,
      locked: false,
      recording: false,
      slug: "deep-dive",
      title: "Deep dive",
    },
  ],
  level: COURSE.LEVEL.INTERMEDIATE,
  previewCount: 1,
  recordedCount: 0,
  slug: "unrecorded",
  title: "Unrecorded project",
}

const RECORDED: ShowcaseCourse = {
  ...UNRECORDED,
  durationMs: 540_000,
  id: "recorded",
  recordedCount: 2,
  slug: "recorded",
  title: "Recorded project",
}

const openLesson = (index: number): ShowcaseCourse["lessons"][number] => ({
  access: LESSON.ACCESS.PREVIEW,
  durationMs: 125_000,
  format: LESSON.FORMAT.VIDEO,
  locked: false,
  recording: false,
  slug: `lesson-${index}`,
  title: `Lesson ${index}`,
})

const FULL: ShowcaseCourse = {
  ...WALKTHROUGH,
  id: "full",
  lessonCount: 23,
  lessons: Array.from({ length: COURSE.SHOWCASE.LESSONS }, (_, index) => openLesson(index)),
  slug: "empty-folder-to-production",
  title: "Empty folder to production",
}

const SKELETONS_PER_COURSE = 6 + COURSE.SHOWCASE.LESSONS * 4

const lessonList = (title: string) => screen.getByRole("link", { name: title }).closest("li")?.querySelector("ol")

const renderShowcase = () =>
  renderWithRouter({
    ui: (
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <CourseShowcase />
      </IntlProvider>
    ),
  })

const showcaseLoaded = async (): Promise<void> => {
  approach()
  await waitFor(() => {
    expect(screen.getByRole("article")).toHaveAttribute("aria-busy", "false")
  })
}

const FIVE_COURSES: ShowcaseCourse[] = [
  WALKTHROUGH,
  TUTORIAL,
  UNRECORDED,
  RECORDED,
  { ...WALKTHROUGH, id: "sequel", slug: "sequel", title: "The sequel" },
]

const expectOnly = (content: Element | null): void => {
  const section = content?.parentElement

  expect(section?.children).toHaveLength(1)
  expect(section?.querySelector('[data-slot="skeleton"], .invisible')).toBeNull()
}

const playButton = () => screen.getByRole("button", { name: copy.tour.play })

beforeEach(() => {
  loadShowcase.mockReset().mockResolvedValue([WALKTHROUGH, TUTORIAL])
})

describe("course showcase data", () => {
  it("renders the static block and one placeholder tile per course without asking for courses until it nears the viewport", () => {
    const { container } = renderShowcase()

    expect(screen.getByRole("heading", { level: 3, name: copy.title })).toBeVisible()
    expect(screen.getByText(copy.body)).toBeVisible()
    expect(screen.getByRole("link", { name: copy.browse })).toHaveAttribute("href", ROUTES.COURSES.INDEX)
    expect(screen.getByRole("article")).toHaveAttribute("aria-busy", "false")
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(COURSE.SHOWCASE.COURSES * SKELETONS_PER_COURSE)
    expect(container.querySelector('[aria-hidden="true"].invisible')).toBeNull()
    expect(loadShowcase).not.toHaveBeenCalled()
  })

  it("links every course with its cover, and the rest of its lessons, once the courses arrive", async () => {
    const { container } = renderShowcase()
    await showcaseLoaded()

    expect(loadShowcase).toHaveBeenCalledOnce()
    expect(screen.getByRole("link", { name: WALKTHROUGH.title })).toHaveAttribute("href", "/courses/code-walkthrough")
    expect(screen.getByRole("link", { name: TUTORIAL.title })).toHaveAttribute("href", "/courses/one-off")
    expect(screen.getByRole("link", { name: nameMatching("+ 5 more lessons") })).toHaveAttribute("href", "/courses/code-walkthrough")
    expect(lessonList(WALKTHROUGH.title)).toHaveClass("grid-rows-[repeat(2,auto)]")
    expect(container.querySelector(`img[src="/media/${COVER_KEY}"]`)).toHaveAttribute("alt", WALKTHROUGH.title)
    expect(container.querySelector(`img[src="/media/${COVER_KEY}"]`)).toHaveAttribute("aria-hidden", "true")
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull()
  })

  it("links the first lessons of a course, opening the free ones and marking the locked ones", async () => {
    renderShowcase()
    await showcaseLoaded()

    const preview = screen.getByRole("link", { name: `Lesson boundaries ${meta.access.preview} 2:05` })
    const account = screen.getByRole("link", { name: `Sessions ${meta.locked.account} 2:05` })

    expect(preview).toHaveAttribute("href", "/courses/code-walkthrough/boundaries")
    expect(account).toHaveAttribute("href", "/courses/code-walkthrough/sessions")
    expect(preview.querySelector(".lucide-play.fill-current")).not.toBeNull()
    expect(account.querySelector(".lucide-lock")).not.toBeNull()
    expect(within(account).getByText(meta.access.account)).toHaveAttribute("aria-hidden", "true")
    expect(within(account).queryByText(meta.access.preview)).toBeNull()
    expect(screen.getByRole("link", { name: /^Billing/u })).toHaveAttribute("href", "/courses/code-walkthrough/billing")
    expect(screen.getByText("Billing").parentElement).toHaveTextContent(withOffer(meta.locked.paid))
  })

  it("sets every lesson title above its tag and its state, locked or open", async () => {
    renderShowcase()
    await showcaseLoaded()

    const preview = screen.getByRole("link", { name: /^Lesson boundaries/u })
    const account = screen.getByRole("link", { name: /^Sessions/u })

    expect(within(preview).getByText("Lesson boundaries")).toHaveClass("font-medium", "text-foreground")
    expect(within(account).getByText("Sessions")).toHaveClass("font-medium", "text-foreground")
    expect(within(preview).getByText(meta.access.preview)).toHaveAttribute("aria-hidden", "false")
    expect(screen.getByText("Billing").parentElement).toHaveTextContent(meta.coming)
    expect(screen.getByText(meta.coming)).toHaveAttribute("data-slot", "lesson-coming")
  })

  it("links a lesson being recorded to its page, like a recorded lesson the viewer can open", async () => {
    loadShowcase.mockResolvedValue([UNRECORDED])
    renderShowcase()
    await showcaseLoaded()

    expect(screen.getByRole("link", { name: /^Intro/u })).toHaveAttribute("href", "/courses/unrecorded/intro")
    expect(screen.getByText("Intro").parentElement).toHaveTextContent(meta.coming)
    expect(screen.getByRole("link", { name: `Deep dive ${withOffer(meta.access.paid)} 9:00` })).toHaveAttribute(
      "href",
      "/courses/unrecorded/deep-dive",
    )
  })

  it("links a text lesson with the icon of a page", async () => {
    loadShowcase.mockResolvedValue([
      {
        ...UNRECORDED,
        lessons: [
          {
            access: LESSON.ACCESS.PREVIEW,
            durationMs: null,
            format: LESSON.FORMAT.TEXT,
            locked: false,
            recording: false,
            slug: "glossary",
            title: "Glossary",
          },
        ],
      },
    ])
    renderShowcase()
    await showcaseLoaded()

    const glossary = screen.getByRole("link", { name: /^Glossary/u })

    expect(glossary).toHaveAttribute("href", "/courses/unrecorded/glossary")
    expect(glossary.querySelector(".lucide-file-text")).not.toBeNull()
  })
})

describe("course showcase counts and placeholders", () => {
  it("says how much of each course is recorded and how many lessons it holds beyond the first ones", async () => {
    loadShowcase.mockResolvedValue([WALKTHROUGH, TUTORIAL, UNRECORDED, RECORDED])
    renderShowcase()
    await showcaseLoaded()

    expect(screen.getByText("Course · Beginner")).toBeVisible()
    expect(screen.getByText("Tutorial · Advanced")).toBeVisible()
    expect(screen.getByText("6 of 8 lessons ready")).toBeVisible()
    expect(screen.getByText("25 min")).toBeVisible()
    expect(screen.getByText("+ 5 more lessons")).toBeVisible()
    expect(screen.getAllByText("2 lessons")).toHaveLength(2)
    expect(screen.getByText("9 min")).toBeVisible()
    expect(screen.getAllByText(/more lessons?$/u)).toHaveLength(1)
    expect(screen.getAllByText(facts.recordingNow)).toHaveLength(2)
    expect(screen.getAllByText("1 free lesson")).toHaveLength(3)
    expect(screen.getAllByText(meta.coming).length).toBeGreaterThan(1)
  })

  it("shows the placeholder tiles while the courses load", () => {
    loadShowcase.mockReturnValue(Promise.withResolvers<Course["showcase"]>().promise)
    const { container } = renderShowcase()
    approach()

    expect(screen.getByRole("article")).toHaveAttribute("aria-busy", "true")
    expect(container.querySelectorAll('[aria-hidden="true"] [data-slot="skeleton"]')).toHaveLength(
      COURSE.SHOWCASE.COURSES * SKELETONS_PER_COURSE,
    )
    expect(container.querySelector(".invisible [data-slot='skeleton']")).toBeNull()
  })

  it("says in one line, with nothing reserved around it, when no course is published", async () => {
    loadShowcase.mockResolvedValue([])
    renderShowcase()
    await showcaseLoaded()

    expectOnly(screen.getByText(copy.empty))

    expect(screen.queryByRole("list")).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: copy.browse })).toHaveAttribute("href", ROUTES.COURSES.INDEX)
  })

  it.each([1, 2, 5])("fits %i courses with no placeholder left below them", async (count) => {
    loadShowcase.mockResolvedValue(FIVE_COURSES.slice(0, count))
    renderShowcase()
    await showcaseLoaded()

    expect(screen.getAllByRole("heading", { level: 4 })).toHaveLength(count)

    expectOnly(screen.getByRole("link", { name: WALKTHROUGH.title }).closest("ul"))
  })

  it("points to the courses page in one line when the courses cannot be loaded", async () => {
    loadShowcase.mockRejectedValue(new Error("offline"))
    renderShowcase()
    approach()

    await expect(screen.findByText(copy.error)).resolves.toBeVisible()

    expectOnly(screen.getByText(copy.error))

    expect(screen.getByRole("link", { name: copy.browse })).toHaveAttribute("href", ROUTES.COURSES.INDEX)
  })
})

describe("course showcase lessons", () => {
  it("numbers each lesson by its place in the course and fills every column of the first course before it counts the rest", async () => {
    loadShowcase.mockResolvedValue([FULL])
    renderShowcase()
    await showcaseLoaded()

    const lessons = lessonList(FULL.title)
    const numbers = [...present(lessons?.querySelectorAll('[data-slot="lesson-number"]'))]

    expect(numbers.map((number) => number.textContent)).toStrictEqual(["01", "02", "03", "04", "05", "06"])
    expect(new Set(numbers.map((number) => number.getAttribute("aria-hidden")))).toStrictEqual(new Set(["true"]))
    expect(lessons).toHaveClass("grid-rows-[repeat(3,auto)]")
    expect(screen.getByRole("link", { name: "Lesson 0 Free preview 2:05" })).toHaveAttribute(
      "href",
      "/courses/empty-folder-to-production/lesson-0",
    )
    expect(screen.getByRole("link", { name: nameMatching("+ 17 more lessons") })).toHaveAttribute(
      "href",
      "/courses/empty-folder-to-production",
    )
  })

  it("shows a phone only the first lessons of a course and counts the rest at that width", async () => {
    loadShowcase.mockResolvedValue([FULL])
    const { container } = renderShowcase()
    await showcaseLoaded()

    const hidden = [...present(lessonList(FULL.title)?.children)].map((lesson) => lesson.classList.contains("max-md:hidden"))
    const shown = `+ ${FULL.lessonCount - COURSE.SHOWCASE.LESSONS} more lessons`
    const shownOnPhone = `+ ${FULL.lessonCount - COURSE.SHOWCASE.PHONE_LESSONS} more lessons`

    expect(hidden).toStrictEqual(Array.from({ length: COURSE.SHOWCASE.LESSONS }, (_, index) => index >= COURSE.SHOWCASE.PHONE_LESSONS))
    expect(container.querySelector('[class*="--phone-lessons"]')).toHaveClass(`[--phone-lessons:${COURSE.SHOWCASE.PHONE_LESSONS}]`)
    expect(screen.getByRole("link", { name: nameMatching(shown) })).toHaveClass("max-md:hidden")
    expect(screen.getByRole("link", { name: nameMatching(shownOnPhone) })).toHaveClass("md:hidden")
  })
})

describe("course tour", () => {
  const pause = vi.fn<HTMLMediaElement["pause"]>()

  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause)
  })

  it("shows the poster with responsive AVIF and WebP sources at the video's size and loads no video", () => {
    const { container } = renderShowcase()
    const poster = container.querySelector("picture img")
    const avif = container.querySelector('picture source[type="image/avif"]')

    expect(screen.queryByLabelText(copy.tour.label)).not.toBeInTheDocument()
    expect(poster).toHaveAttribute("width", "1600")
    expect(poster).toHaveAttribute("height", "900")
    expect(poster).toHaveAttribute("loading", "lazy")
    expect(poster?.getAttribute("srcset")).toMatch(/\.webp 800w, .+\.webp 1600w$/u)
    expect(avif?.getAttribute("srcset")).toMatch(/\.avif 800w, .+\.avif 1600w$/u)
    expect(avif).toHaveAttribute("sizes", poster?.getAttribute("sizes"))
  })

  it("shows the poster and plays the video of the page's locale", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/ja-JP/"))
    const user = userEvent.setup({ delay: null })
    const { container } = renderShowcase()

    expect(container.querySelector("picture img")?.getAttribute("srcset")).toMatch(
      /\/ja-JP\/course-tour-800\.webp 800w, .+\/ja-JP\/course-tour\.webp 1600w$/u,
    )

    await user.click(playButton())

    expect(
      [...screen.getByLabelText(copy.tour.label).querySelectorAll("source")].map((source) => source.getAttribute("src")),
    ).toStrictEqual([expect.stringMatching(/\/ja-JP\/course-tour\.webm$/u), expect.stringMatching(/\/ja-JP\/course-tour\.mp4$/u)])
  })

  it("plays in place with native controls and hides the poster once the first frame is on screen", async () => {
    const user = userEvent.setup({ delay: null })
    const focus = vi.spyOn(HTMLElement.prototype, "focus")
    const { container } = renderShowcase()

    await user.click(playButton())

    const video = screen.getByLabelText(copy.tour.label)

    expect(focus.mock.contexts).toContain(video)
    expect(video).toHaveAttribute("autoplay")
    expect(video).toHaveAttribute("controls")
    expect(video).toHaveProperty("muted", true)
    expect(video).toHaveAttribute("width", "1600")
    expect(video).toHaveAccessibleDescription(copy.tour.body)
    expect([...video.querySelectorAll("source")].map((source) => source.getAttribute("type"))).toStrictEqual(["video/webm", "video/mp4"])
    expect(screen.queryByRole("button", { name: copy.tour.play })).not.toBeInTheDocument()
    expect(container.querySelector("picture")).not.toHaveClass("invisible")

    fireEvent.playing(video)

    expect(container.querySelector("picture")).toHaveClass("invisible")
  })

  it("stops the tour when the block leaves the page", async () => {
    const user = userEvent.setup({ delay: null })
    const { unmount } = renderShowcase()

    await user.click(playButton())
    const video = screen.getByLabelText(copy.tour.label)
    unmount()

    expect(pause.mock.contexts).toStrictEqual([video])
  })
})
