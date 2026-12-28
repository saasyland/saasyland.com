import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LANDING_VIDEOS } from "~/src/modules/_core/constants/landing-videos"

import { landingMedia, landingPosterSrcSet, playWhileVisible, takeOverVideo } from "~/src/lib/landing/landing-media"
import { intersectionObserver, observersOf, reportIntersection } from "~/src/lib/testing/lib/intersection-observer"
import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"

const PERCENT = 100

const OFFSET_SECONDS = 4

const reducedMotion = (matches: boolean): void => {
  stubMatchMedia(() => matches)
}

beforeEach(() => {
  reducedMotion(false)
})

describe("landing media files", () => {
  it("finds a file of the locale's folder and refuses one that is missing", () => {
    expect(landingMedia({ file: "app-tour.webm", locale: I18N.DEFAULT_LOCALE })).toContain(`/${I18N.DEFAULT_LOCALE}/app-tour`)
    expect(() => landingMedia({ file: "missing.webm", locale: I18N.DEFAULT_LOCALE })).toThrow(
      `has no media file ${I18N.DEFAULT_LOCALE}/missing.webm`,
    )
  })

  it("lists every poster width and then the full size in a source set", () => {
    const srcSet = landingPosterSrcSet({ format: LANDING_VIDEOS.POSTER_FORMAT.WEBP, locale: I18N.DEFAULT_LOCALE, name: "app-tour" })

    expect(srcSet.split(", ").map((candidate) => candidate.split(" ").at(-1))).toStrictEqual([
      ...LANDING_VIDEOS.POSTER_WIDTHS["app-tour"].map((width) => `${width}w`),
      `${LANDING_VIDEOS.SIZES["app-tour"].width}w`,
    ])
  })
})

describe("play while visible", () => {
  it("plays from the offset once the video is in view, pauses it out of view and stops watching on cleanup", () => {
    const video = document.createElement("video")
    const play = vi.spyOn(video, "play").mockResolvedValue()
    const pause = vi.spyOn(video, "pause").mockReturnValue()

    const stop = playWhileVisible({ offsetSeconds: OFFSET_SECONDS, video })

    expect(observersOf(video).map(({ options }) => options)).toStrictEqual([{ threshold: LANDING_VIDEOS.LOOP_VISIBLE_PERCENT / PERCENT }])

    reportIntersection({ isIntersecting: true, target: video })

    expect(video.currentTime).toBe(OFFSET_SECONDS)
    expect(play).toHaveBeenCalledOnce()

    reportIntersection({ isIntersecting: false, target: video })

    expect(pause).toHaveBeenCalledOnce()

    stop()

    expect(intersectionObserver.disconnect).toHaveBeenCalledOnce()
  })

  it("keeps the playhead where it is once the video has played", () => {
    const video = document.createElement("video")
    vi.spyOn(video, "play").mockRejectedValue(new Error("Playback refused"))
    video.currentTime = 1

    playWhileVisible({ offsetSeconds: OFFSET_SECONDS, video })
    reportIntersection({ isIntersecting: true, target: video })

    expect(video.currentTime).toBe(1)
  })

  it("never watches or plays a video for a visitor who asks for reduced motion", () => {
    reducedMotion(true)
    const video = document.createElement("video")
    const play = vi.spyOn(video, "play")

    playWhileVisible({ offsetSeconds: 0, video })()

    expect(observersOf(video)).toStrictEqual([])
    expect(play).not.toHaveBeenCalled()
    expect(intersectionObserver.disconnect).not.toHaveBeenCalled()
  })
})

describe("take over video", () => {
  it("focuses the video without scrolling and pauses it when it leaves the page", () => {
    const video = document.createElement("video")
    const focus = vi.spyOn(video, "focus")
    const pause = vi.spyOn(video, "pause").mockReturnValue()

    takeOverVideo(video)()

    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true })
    expect(pause).toHaveBeenCalledOnce()
  })
})
