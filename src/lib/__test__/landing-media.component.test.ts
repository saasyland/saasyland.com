import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { stubMatchMedia } from "~/src/platform/testing/lib/match-media"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LANDING_LOOP_VISIBLE_PERCENT, LANDING_VIDEO_POSTER_WIDTHS, LANDING_VIDEO_SIZES } from "~/src/data/landing-videos"

import { landingMedia, landingPosterSrcSet, playWhileVisible, takeOverVideo } from "~/src/lib/landing-media"

type Entry = Pick<IntersectionObserverEntry, "isIntersecting">

const PERCENT = 100

const OFFSET_SECONDS = 4

const observers: { readonly notify: (entries: Entry[]) => void; readonly options: IntersectionObserverInit | undefined }[] = []
const observe = vi.fn<(element: Element) => void>()
const disconnect = vi.fn<() => void>()

class TestIntersectionObserver {
  public readonly observe = observe
  public readonly disconnect = disconnect

  public constructor(notify: (entries: Entry[]) => void, options?: IntersectionObserverInit) {
    observers.push({ notify, options })
  }
}

const reducedMotion = (matches: boolean): void => {
  stubMatchMedia(() => matches)
}

const intersect = (entries: Entry[]): void => {
  for (const { notify } of observers) {
    notify(entries)
  }
}

beforeEach(() => {
  observers.length = 0
  observe.mockReset()
  disconnect.mockReset()
  vi.stubGlobal("IntersectionObserver", TestIntersectionObserver)
  reducedMotion(false)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("landing media files", () => {
  it("finds a file of the locale's folder and refuses one that is missing", () => {
    expect(landingMedia({ file: "app-tour.webm", locale: I18N.DEFAULT_LOCALE })).toContain(`/${I18N.DEFAULT_LOCALE}/app-tour`)
    expect(() => landingMedia({ file: "missing.webm", locale: I18N.DEFAULT_LOCALE })).toThrow(/expected string/u)
  })

  it("lists every poster width and then the full size in a source set", () => {
    const srcSet = landingPosterSrcSet({ format: "webp", locale: I18N.DEFAULT_LOCALE, name: "app-tour" })

    expect(
      srcSet
        .split(", ")
        .map((candidate) => candidate.split(" "))
        .map(([, width]) => width),
    ).toStrictEqual([
      ...LANDING_VIDEO_POSTER_WIDTHS["app-tour"].map((width) => `${String(width)}w`),
      `${String(LANDING_VIDEO_SIZES["app-tour"].width)}w`,
    ])
  })
})

describe("play while visible", () => {
  it("plays from the offset once the video is in view, pauses it out of view and stops watching on cleanup", () => {
    const video = document.createElement("video")
    const play = vi.spyOn(video, "play").mockResolvedValue()
    const pause = vi.spyOn(video, "pause").mockReturnValue()

    const stop = playWhileVisible({ offsetSeconds: OFFSET_SECONDS, video })

    expect(observe).toHaveBeenCalledExactlyOnceWith(video)
    expect(observers.map(({ options }) => options)).toStrictEqual([{ threshold: LANDING_LOOP_VISIBLE_PERCENT / PERCENT }])

    intersect([{ isIntersecting: true }])

    expect(video.currentTime).toBe(OFFSET_SECONDS)
    expect(play).toHaveBeenCalledOnce()

    intersect([{ isIntersecting: false }])
    intersect([])

    expect(pause).toHaveBeenCalledTimes(2)

    stop()

    expect(disconnect).toHaveBeenCalledOnce()
  })

  it("keeps the playhead where it is once the video has played", () => {
    const video = document.createElement("video")
    vi.spyOn(video, "play").mockRejectedValue(new Error("Playback refused"))
    video.currentTime = 1

    playWhileVisible({ offsetSeconds: OFFSET_SECONDS, video })
    intersect([{ isIntersecting: true }])

    expect(video.currentTime).toBe(1)
  })

  it("never watches or plays a video for a visitor who asks for reduced motion", () => {
    reducedMotion(true)
    const video = document.createElement("video")
    const play = vi.spyOn(video, "play")

    playWhileVisible({ offsetSeconds: 0, video })()

    expect(observers).toStrictEqual([])
    expect(play).not.toHaveBeenCalled()
    expect(disconnect).not.toHaveBeenCalled()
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
