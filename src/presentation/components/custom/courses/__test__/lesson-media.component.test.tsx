import { type ComponentProps, type ReactNode, useSyncExternalStore } from "react"

import { QueryClient } from "@tanstack/react-query"
import { getRequest } from "@tanstack/react-start/server"
import { act, cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { MediaTextCue, useCreateTextTrack } from "@videojs/react"
import { VideoPlayer, usePlayer } from "@videojs/react/video"
import { IntlProvider } from "use-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { locateLesson } from "~/src/modules/lesson/lesson.utils"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"
import type { Video } from "~/src/modules/video/video.types"

import { COURSE_SLUG, page } from "~/src/routes/__test__/data/course-pages"

import { createTestRequestUrl } from "~/src/lib/testing/lib/test-request"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { KeyMoments } from "~/src/presentation/components/custom/courses/key-moments"
import { LessonMedia } from "~/src/presentation/components/custom/courses/lesson-media"
import { LessonTranscript } from "~/src/presentation/components/custom/courses/lesson-transcript"

import messages from "~/messages/en-US/pages.courses.json"
import { ROUTES } from "~/src/routes"

const player = vi.hoisted(() => ({ play: vi.fn<() => Promise<void>>(), seek: vi.fn<(seconds: number) => Promise<void>>() }))
const playerProps = vi.hoisted(() => new Map<"props", Pick<ComponentProps<typeof VideoPlayer>, "poster" | "title">>())
const container = vi.hoisted(() => new Map<"element", HTMLElement>())
const cues = vi.hoisted(() => new Map<"active" | "all", MediaTextCue[]>())
const cueListeners = vi.hoisted(() => new Set<() => void>())
const NO_CUES = vi.hoisted((): MediaTextCue[] => [])
const scrollIntoView = vi.hoisted(() => vi.fn<(options?: boolean | ScrollIntoViewOptions) => void>())
const lessonPage = vi.hoisted(() => vi.fn<() => Lesson["page"]>())
const createTrack = vi.hoisted(() => vi.fn<typeof useCreateTextTrack>())

vi.mock(import("~/src/hooks/courses/use-lesson-page"), () => ({ useLessonPage: lessonPage }))

vi.mock(import("@videojs/react/video"), { spy: true })

vi.mock(import("@videojs/react"), () => ({
  useActiveTextCues: () =>
    useSyncExternalStore(
      (listener) => {
        cueListeners.add(listener)

        return () => {
          cueListeners.delete(listener)
        }
      },
      () => cues.get("active") ?? NO_CUES,
    ),

  useContainer: () => container.get("element") ?? null,
  useCreateTextTrack: createTrack,
  useTextCues: () => cues.get("all") ?? [],
}))

const LESSON_SLUG = "boundaries"
const BASE = "/media/a.b/video"

const PLAYBACK: Video["playback"] = {
  captions: [
    { locale: I18N.SUPPORTED_LOCALE.EN_US, src: `${BASE}/captions/en-US.vtt` },
    { locale: I18N.SUPPORTED_LOCALE.PL_PL, src: `${BASE}/captions/pl-PL.vtt` },
  ],
  poster: `${BASE}/poster.webp`,
  posterSmall: `${BASE}/poster-960.webp`,
  src: `${BASE}/master.m3u8`,
  storyboard: `${BASE}/storyboard.vtt`,
}

const MOMENTS = [
  { label: "The modules folder", seconds: 75 },
  { label: "One table", seconds: 3725 },
]

const VIDEO_LESSON: Lesson["detail"] = {
  access: LESSON.ACCESS.PREVIEW,
  attachments: [],
  captionLocales: [],
  captioned: true,
  chapterId: "chapter",
  completed: false,
  description: "",
  durationMs: 125_000,
  format: LESSON.FORMAT.VIDEO,
  id: "lesson",
  keyMoments: MOMENTS,
  locked: false,
  positionMs: 0,
  recording: false,
  slug: LESSON_SLUG,
  summary: "Start here.",
  title: "Boundaries",
}

const FIRST_CUE: MediaTextCue = { endTime: 1, id: "first", startTime: 0, text: "Every feature starts at a module." }
const SECOND_CUE: MediaTextCue = { endTime: 62, id: "second", startTime: 61, text: "Open the modules folder." }
const CUES = [FIRST_CUE, SECOND_CUE]
const CUE_TOP = 240
const TRANSCRIPT_HEIGHT = 384
const CUE_SCROLL_TOP = 112

const showLesson = (overrides: Partial<Lesson["detail"]> = {}): void => {
  const lesson = { ...VIDEO_LESSON, ...overrides }
  const lessons = [lesson]

  lessonPage.mockReturnValue({
    ...page({ lessons, viewer: { mustConfirmEmail: false, signedIn: false } }),
    ...locateLesson({ lessons, slug: lesson.slug }),
    lesson,
    withheld: false,
  })
}

const playCues = (active: MediaTextCue[]): void => {
  cues.set("active", active)
  act(() => {
    for (const listener of cueListeners) {
      listener()
    }
  })
}

const render = ({
  locale = I18N.DEFAULT_LOCALE,
  playback = PLAYBACK,
  ui,
}: {
  readonly locale?: I18n["locale"]
  readonly playback?: Video["playback"]
  readonly ui: ReactNode
}) => {
  const pathname = localizePathname({ locale, pathname: ROUTES.COURSES.INDEX })
  vi.mocked(getRequest).mockReturnValue(new Request(createTestRequestUrl(pathname)))
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  queryClient.setQueryData(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug: LESSON_SLUG }).queryKey, playback)

  return renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
        {ui}
      </IntlProvider>
    ),
  })
}

beforeEach(() => {
  showLesson()
  vi.mocked(usePlayer, { partial: true }).mockReturnValue(player)
  vi.mocked(VideoPlayer).mockImplementation(({ children, poster, title }) => {
    playerProps.set("props", { poster, title })

    return children
  })
  player.seek.mockResolvedValue()
  player.play.mockResolvedValue()
  const element = document.createElement("div")
  element.scrollIntoView = scrollIntoView
  container.set("element", element)
})

afterEach(() => {
  playerProps.clear()
  container.clear()
  cues.clear()
})

describe(LessonMedia, () => {
  it("gives the player the lesson's title and the poster of a lesson that plays", () => {
    render({
      ui: (
        <LessonMedia>
          <p>Lesson body</p>
        </LessonMedia>
      ),
    })

    expect(screen.getByText("Lesson body")).toBeVisible()
    expect(playerProps.get("props")).toStrictEqual({ poster: PLAYBACK.poster, title: "Boundaries" })
  })

  it("asks for no stream when the lesson does not play", () => {
    showLesson({ locked: true, slug: "billing" })
    render({
      ui: (
        <LessonMedia>
          <p>Locked body</p>
        </LessonMedia>
      ),
    })

    expect(playerProps.get("props")).toStrictEqual({ poster: undefined, title: "Boundaries" })
  })
})

describe(KeyMoments, () => {
  it("seeks to a key moment, plays from there and adds the moments as chapters", async () => {
    const user = userEvent.setup({ delay: null })
    render({ ui: <KeyMoments /> })

    await user.click(screen.getByRole("button", { name: "1:02:05 One table" }))

    expect(screen.getByRole("heading", { level: 2, name: messages.lesson.keyMoments })).toBeVisible()
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" })
    expect(player.seek).toHaveBeenCalledWith(3725)
    expect(player.play).toHaveBeenCalledOnce()
    expect(createTrack).toHaveBeenCalledWith({
      cues: [
        { startTime: 75, text: "The modules folder" },
        { startTime: 3725, text: "One table" },
      ],
      kind: "chapters",
    })
  })

  it("plays with the click, while the jump still loads the video", async () => {
    const user = userEvent.setup({ delay: null })
    player.seek.mockReturnValue(Promise.withResolvers<void>().promise)
    render({ ui: <KeyMoments /> })

    await user.click(screen.getByRole("button", { name: "1:15 The modules folder" }))

    expect(player.play).toHaveBeenCalledOnce()
  })

  it("seeks even before the player's frame has mounted", async () => {
    const user = userEvent.setup({ delay: null })
    container.clear()
    render({ ui: <KeyMoments /> })

    await user.click(screen.getByRole("button", { name: "1:15 The modules folder" }))

    expect(player.seek).toHaveBeenCalledWith(75)
  })

  it("lists the moments of a lesson that cannot play without seeking", () => {
    showLesson({ locked: true })
    render({ ui: <KeyMoments /> })

    expect(screen.getByText("The modules folder")).toBeVisible()
    expect(screen.queryByRole("button")).toBeNull()
    expect(createTrack).not.toHaveBeenCalled()
  })

  it("says nothing about a lesson without key moments", () => {
    showLesson({ keyMoments: [] })
    const { container: root } = render({ ui: <KeyMoments /> })

    expect(root).toBeEmptyDOMElement()
  })
})

describe(LessonTranscript, () => {
  it("reads the captions in the page's language, marks the line playing now and seeks to a line", async () => {
    const user = userEvent.setup({ delay: null })
    cues.set("all", CUES)
    cues.set("active", [SECOND_CUE])
    render({ locale: I18N.SUPPORTED_LOCALE.PL_PL, ui: <LessonTranscript /> })

    const transcript = screen.getByRole("list")

    expect(transcript).toHaveAttribute("lang", I18N.SUPPORTED_LOCALE.PL_PL)
    expect(createTrack).toHaveBeenCalledWith({
      kind: "metadata",
      label: "transcript",
      language: I18N.SUPPORTED_LOCALE.PL_PL,
      src: `${BASE}/captions/pl-PL.vtt`,
    })
    expect(screen.getByRole("button", { name: "1:01 Open the modules folder." })).toHaveAttribute("aria-current", "true")
    expect(screen.getByRole("button", { name: "0:00 Every feature starts at a module." })).toHaveAttribute("aria-current", "false")

    await user.click(screen.getByRole("button", { name: "0:00 Every feature starts at a module." }))

    expect(player.seek).toHaveBeenCalledWith(0)
  })

  it("keeps the line playing now a third of the way down the transcript as the video plays", () => {
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockReturnValue(CUE_TOP)
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(TRANSCRIPT_HEIGHT)
    const scrollTop = vi.spyOn(Element.prototype, "scrollTop", "set")
    cues.set("all", CUES)
    cues.set("active", [FIRST_CUE])
    render({ ui: <LessonTranscript /> })

    expect(scrollTop).toHaveBeenCalledExactlyOnceWith(CUE_SCROLL_TOP)
    expect(scrollTop.mock.contexts).toStrictEqual([screen.getByRole("list")])

    playCues([SECOND_CUE])

    expect(scrollTop).toHaveBeenCalledTimes(2)

    playCues([])

    expect(scrollTop).toHaveBeenCalledTimes(2)
  })

  it("falls back to the English captions, then to the first ones", () => {
    cues.set("all", CUES)
    render({ locale: I18N.SUPPORTED_LOCALE.DE_DE, ui: <LessonTranscript /> })

    expect(createTrack).toHaveBeenLastCalledWith(expect.objectContaining({ language: I18N.SUPPORTED_LOCALE.EN_US }))
    expect(new Set(screen.getAllByRole("button").map((button) => button.getAttribute("aria-current")))).toStrictEqual(new Set(["false"]))

    cleanup()
    render({
      locale: I18N.SUPPORTED_LOCALE.DE_DE,
      playback: { ...PLAYBACK, captions: PLAYBACK.captions.slice(1) },
      ui: <LessonTranscript />,
    })

    expect(createTrack).toHaveBeenLastCalledWith(expect.objectContaining({ language: I18N.SUPPORTED_LOCALE.PL_PL }))
  })

  it("holds the transcript's place while its lines load, and says nothing when the video has no captions", () => {
    render({ ui: <LessonTranscript /> })

    expect(screen.getByRole("region", { name: messages.lesson.transcript })).toHaveAttribute("aria-busy", "true")
    expect(screen.queryByRole("list")).toBeNull()

    cleanup()
    const { container: bare } = render({
      playback: { ...PLAYBACK, captions: [] },
      ui: <LessonTranscript />,
    })

    expect(bare).toBeEmptyDOMElement()
    expect(screen.queryByRole("heading", { name: messages.lesson.transcript })).toBeNull()
  })
})
