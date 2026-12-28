import { noop } from "@tanstack/react-query"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { LANDING_VIDEOS } from "~/src/modules/_core/constants/landing-videos"
import { PAGE_MOTION } from "~/src/modules/_core/constants/page-motion"
import type { LandingVideos } from "~/src/modules/_core/types/landing-videos"

import { attemptAsync } from "~/src/lib/errors/result"

const LANDING_MEDIA = import.meta.glob<string>("./*/*.{avif,mp4,webm,webp}", {
  base: "/src/presentation/assets/motion",
  eager: true,
  import: "default",
  query: "?url",
})

const PERCENT = 100

const VISIBLE_FRACTION = LANDING_VIDEOS.LOOP_VISIBLE_PERCENT / PERCENT

export const landingMedia = ({ file, locale }: { readonly file: string; readonly locale: I18n["locale"] }): string => {
  const url = LANDING_MEDIA[`./${locale}/${file}`]

  if (url) {
    return url
  }

  throw new Error(`The landing page has no media file ${locale}/${file}`)
}

const posterCandidate = ({
  file,
  locale,
  width,
}: {
  readonly file: string
  readonly locale: I18n["locale"]
  readonly width: number
}): string => `${landingMedia({ file, locale })} ${width}w`

export const landingPosterSrcSet = ({
  format,
  locale,
  name,
}: {
  readonly format: LandingVideos["posterFormat"]
  readonly locale: I18n["locale"]
  readonly name: LandingVideos["id"]
}): string =>
  [
    ...LANDING_VIDEOS.POSTER_WIDTHS[name].map((width) => posterCandidate({ file: `${name}-${width}.${format}`, locale, width })),
    posterCandidate({ file: `${name}.${format}`, locale, width: LANDING_VIDEOS.SIZES[name].width }),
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
  if (globalThis.matchMedia(PAGE_MOTION.REDUCED_QUERY).matches) {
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
