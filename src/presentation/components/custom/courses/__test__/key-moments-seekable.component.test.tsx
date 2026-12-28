import { render, screen } from "@testing-library/react"
import { VideoPlayer } from "@videojs/react/video"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { locateLesson } from "~/src/modules/lesson/lesson.utils"
import type { Video } from "~/src/modules/video/video.types"

import { page } from "~/src/routes/__test__/data/course-pages"

import { KeyMomentsSeekable } from "~/src/presentation/components/custom/courses/key-moments-seekable"
import { RecordingPlayer } from "~/src/presentation/components/custom/courses/recording-player"

const lessonPage = vi.hoisted(() => vi.fn<() => Lesson["page"]>())

vi.mock(import("~/src/hooks/courses/use-lesson-page"), () => ({ useLessonPage: lessonPage }))

const BASE = "/media/a.b/video"

const PLAYBACK: Video["playback"] = {
  captions: [],
  poster: `${BASE}/poster.webp`,
  posterSmall: `${BASE}/poster-960.webp`,
  src: `${BASE}/master.m3u8`,
  storyboard: `${BASE}/storyboard.vtt`,
}

const VIDEO_LESSON: Lesson["detail"] = {
  access: LESSON.ACCESS.PREVIEW,
  attachments: [],
  captionLocales: [],
  captioned: false,
  chapterId: "chapter",
  completed: false,
  description: "",
  durationMs: 125_000,
  format: LESSON.FORMAT.VIDEO,
  id: "boundaries",
  keyMoments: [{ label: "The modules folder", seconds: 75 }],
  locked: false,
  positionMs: 0,
  recording: false,
  slug: "boundaries",
  summary: "Start here.",
  title: "Boundaries",
}

const NEXT_LESSON: Lesson["detail"] = {
  ...VIDEO_LESSON,
  id: "billing",
  keyMoments: [{ label: "The checkout", seconds: 30 }],
  slug: "billing",
  title: "Billing",
}

const lessonPlayer = (lesson: Lesson["detail"]) => {
  const lessons = [lesson]
  lessonPage.mockReturnValue({
    ...page({ lessons, viewer: { mustConfirmEmail: false, signedIn: false } }),
    ...locateLesson({ lessons, slug: lesson.slug }),
    lesson,
    withheld: false,
  })

  return (
    <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone={I18N.DEFAULT_TIMEZONE}>
      <VideoPlayer title={lesson.title}>
        <RecordingPlayer key={lesson.id} playback={PLAYBACK} title={lesson.title} />
        <KeyMomentsSeekable />
      </VideoPlayer>
    </IntlProvider>
  )
}

describe(KeyMomentsSeekable, () => {
  it("replaces its chapters when the page moves to another lesson and the player stays", () => {
    const { rerender } = render(lessonPlayer(VIDEO_LESSON))

    expect(screen.getByRole("button", { name: "1:15 The modules folder" })).toBeVisible()

    rerender(lessonPlayer(NEXT_LESSON))

    expect(screen.getByRole("button", { name: "0:30 The checkout" })).toBeVisible()
    expect(screen.queryByRole("button", { name: "1:15 The modules folder" })).toBeNull()
  })
})
