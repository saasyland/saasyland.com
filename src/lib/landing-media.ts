import { noop } from "@tanstack/react-query"
import * as zod from "zod"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { REDUCED_MOTION_QUERY } from "~/src/modules/_core/constants/motion"

import {
  LANDING_LOOP_VISIBLE_PERCENT,
  LANDING_VIDEO_POSTER_WIDTHS,
  LANDING_VIDEO_SIZES,
  type LandingVideoId,
} from "~/src/data/landing-videos"

import { attemptAsync } from "~/src/lib/result"

const LANDING_MEDIA = import.meta.glob<string>("./*/*.{avif,mp4,webm,webp}", {
  base: "/src/presentation/assets/motion",
  eager: true,
  import: "default",
  query: "?url",
})

const PERCENT = 100

const VISIBLE_FRACTION = LANDING_LOOP_VISIBLE_PERCENT / PERCENT

export const landingMedia = ({ file, locale }: { readonly file: string; readonly locale: SupportedLocale }): string =>
  zod.string().parse(LANDING_MEDIA[`./${locale}/${file}`])

const posterCandidate = ({
  file,
  locale,
  width,
}: {
  readonly file: string
  readonly locale: SupportedLocale
  readonly width: number
}): string => `${landingMedia({ file, locale })} ${String(width)}w`

export const landingPosterSrcSet = ({
  format,
  locale,
  name,
}: {
  readonly format: string
  readonly locale: SupportedLocale
  readonly name: LandingVideoId
}): string =>
  [
    ...LANDING_VIDEO_POSTER_WIDTHS[name].map((width) => posterCandidate({ file: `${name}-${String(width)}.${format}`, locale, width })),
    posterCandidate({ file: `${name}.${format}`, locale, width: LANDING_VIDEO_SIZES[name].width }),
  ].join(", ")

const play = ({ offsetSeconds, video }: { readonly offsetSeconds: number; readonly video: HTMLVideoElement }): void => {
  if (offsetSeconds > 0 && video.currentTime === 0) {
    video.currentTime = offsetSeconds
  }

  void attemptAsync(() => video.play())
}

export const playWhileVisible = ({
  offsetSeconds,
  video,
}: {
  readonly offsetSeconds: number
  readonly video: HTMLVideoElement
}): (() => void) => {
  if (globalThis.matchMedia(REDUCED_MOTION_QUERY).matches) {
    return noop
  }

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting === true) {
        play({ offsetSeconds, video })

        return
      }

      video.pause()
    },
    { threshold: VISIBLE_FRACTION },
  )
  observer.observe(video)

  return () => {
    observer.disconnect()
  }
}

export const takeOverVideo = (video: HTMLVideoElement): (() => void) => {
  video.focus({ preventScroll: true })

  return () => {
    video.pause()
  }
}
