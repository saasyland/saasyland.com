import type { ComponentProps } from "react"

import { getRequest } from "@tanstack/react-start/server"
import { fireEvent, render, screen } from "@testing-library/react"
import { VideoPlayer } from "@videojs/react/video"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import type { Video } from "~/src/modules/video/video.types"

import { present } from "~/src/lib/testing/lib/present"
import { createTestRequestUrl } from "~/src/lib/testing/lib/test-request"

import { RecordingPlayer } from "~/src/presentation/components/custom/courses/recording-player"

import { ROUTES } from "~/src/routes"

const BASE = "/media/abc.0123/0195a2b4-6c8d-7e9f-8a0b-1c2d3e4f5a6b"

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

const CHOSEN_POSITION = 50
const PLAYER_TITLE = "Middleware"
const SAVED_POSITION = 42.5

const renderPlayer = (locale: typeof I18N.SUPPORTED_LOCALE.EN_US | typeof I18N.SUPPORTED_LOCALE.PL_PL) => {
  const pathname = localizePathname({ locale, pathname: ROUTES.COURSES.INDEX })
  vi.mocked(getRequest).mockReturnValue(new Request(createTestRequestUrl(pathname)))

  return render(
    <IntlProvider locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
      <VideoPlayer poster={PLAYBACK.poster} title="Module boundaries">
        <RecordingPlayer className="max-w-4xl" playback={PLAYBACK} sizes="100vw" title={PLAYER_TITLE} />
      </VideoPlayer>
    </IntlProvider>,
  )
}

const renderSavedPosition = (listeners?: Pick<ComponentProps<typeof RecordingPlayer>, "onEnded" | "onPause" | "onProgress">) => {
  const { container } = render(
    <IntlProvider
      locale={I18N.SUPPORTED_LOCALE.EN_US}
      messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
      timeZone={I18N.DEFAULT_TIMEZONE}
    >
      <VideoPlayer poster={PLAYBACK.poster} title="Module boundaries">
        <RecordingPlayer {...listeners} playback={PLAYBACK} sizes="100vw" startAt={SAVED_POSITION} title={PLAYER_TITLE} />
      </VideoPlayer>
    </IntlProvider>,
  )

  return present(container.querySelector("video"))
}

describe(RecordingPlayer, () => {
  it("loads the storyboard for seek previews and every caption track", () => {
    const { container } = renderPlayer(I18N.SUPPORTED_LOCALE.EN_US)
    const tracks = [...container.querySelectorAll("track")].map((track) => ({
      default: track.default,
      kind: track.kind,
      label: track.label,
      language: track.srclang,
      src: track.getAttribute("src"),
    }))

    expect(tracks).toStrictEqual([
      { default: true, kind: "metadata", label: "thumbnails", language: "", src: PLAYBACK.storyboard },
      { default: true, kind: "captions", label: "English", language: I18N.SUPPORTED_LOCALE.EN_US, src: PLAYBACK.captions[0]?.src },
      { default: false, kind: "captions", label: "Polski", language: I18N.SUPPORTED_LOCALE.PL_PL, src: PLAYBACK.captions[1]?.src },
    ])
  })

  it("turns on the captions in the page's language", () => {
    const { container } = renderPlayer(I18N.SUPPORTED_LOCALE.PL_PL)

    expect(container.querySelector('track[srclang="pl-PL"]')).toHaveProperty("default", true)
    expect(container.querySelector('track[srclang="en-US"]')).toHaveProperty("default", false)
  })

  it("offers the poster at two widths and fills the frame", () => {
    const { container } = renderPlayer(I18N.SUPPORTED_LOCALE.EN_US)
    const poster = container.querySelector(`img[src="${PLAYBACK.poster}"]`)

    expect(poster).toHaveAttribute("srcset", `${PLAYBACK.posterSmall} 960w, ${PLAYBACK.poster} 1920w`)
    expect(poster).toHaveAttribute("sizes", "100vw")
    expect(poster).toHaveAttribute("alt", PLAYER_TITLE)
    expect(poster).toHaveAttribute("aria-hidden", "true")
    expect(container.firstElementChild).toHaveClass("aspect-video", "max-w-4xl")
    expect(screen.getAllByRole("button").length).toBeGreaterThan(0)
  })

  it("resumes at the saved position", () => {
    const video = renderSavedPosition()

    fireEvent.loadedMetadata(video)

    expect(video.currentTime).toBe(SAVED_POSITION)
  })

  it("keeps the position chosen while the video loads", () => {
    const video = renderSavedPosition()
    video.currentTime = CHOSEN_POSITION
    vi.spyOn(video, "seeking", "get").mockReturnValue(true)

    fireEvent.loadedMetadata(video)

    expect(video.currentTime).toBe(CHOSEN_POSITION)
  })

  it("makes no jump, which would load the video, without a saved position", () => {
    const { container } = renderPlayer(I18N.SUPPORTED_LOCALE.EN_US)
    const video = present(container.querySelector("video"))
    const setPosition = vi.spyOn(video, "currentTime", "set")

    fireEvent.loadedMetadata(video)

    expect(setPosition).not.toHaveBeenCalled()
  })

  it("reports progress, a pause before the end and the end", () => {
    const onEnded = vi.fn<() => void>()
    const onPause = vi.fn<(seconds: number) => void>()
    const onProgress = vi.fn<(seconds: number) => void>()
    const video = renderSavedPosition({ onEnded, onPause, onProgress })

    video.currentTime = CHOSEN_POSITION
    fireEvent.timeUpdate(video)
    fireEvent.pause(video)
    Object.defineProperty(video, "ended", { value: true })
    fireEvent.pause(video)
    fireEvent.ended(video)

    expect(onProgress).toHaveBeenCalledWith(CHOSEN_POSITION)
    expect(onPause).toHaveBeenCalledExactlyOnceWith(CHOSEN_POSITION)
    expect(onEnded).toHaveBeenCalledOnce()
  })

  it("ignores events without listeners", () => {
    const { container } = renderPlayer(I18N.SUPPORTED_LOCALE.EN_US)
    const video = present(container.querySelector("video"))

    fireEvent.timeUpdate(video)
    fireEvent.pause(video)
    fireEvent.ended(video)

    expect(video.currentTime).toBe(0)
  })
})
