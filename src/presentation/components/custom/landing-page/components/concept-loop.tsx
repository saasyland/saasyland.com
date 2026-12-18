import { type JSX, useCallback, useState } from "react"
import { preload } from "react-dom"

import { noop } from "@tanstack/react-query"
import * as zod from "zod"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import {
  LANDING_LOOP_VISIBLE_PERCENT,
  LANDING_VIDEO_POSTER_WIDTHS,
  LANDING_VIDEO_SIZES,
  type LandingVideoId,
} from "~/src/data/landing-videos"
import { REDUCED_MOTION_QUERY } from "~/src/presentation/theme/motion"

import { cn } from "~/src/lib/cn"

const LOOP_MEDIA = import.meta.glob<string>(["./*/*.{webm,webp}", "!./*/course-tour*"], {
  base: "/src/presentation/assets/motion",
  eager: true,
  import: "default",
  query: "?url",
})

const PERCENT = 100

const VISIBLE_FRACTION = LANDING_LOOP_VISIBLE_PERCENT / PERCENT

const DECORATIVE = { "aria-hidden": true } as const

const play = ({ offsetSeconds, video }: { readonly offsetSeconds: number; readonly video: HTMLVideoElement }): void => {
  if (offsetSeconds > 0 && video.currentTime === 0) {
    video.currentTime = offsetSeconds
  }

  video.play().catch(noop)
}

const sizedPosterFile = ({ name, width }: { readonly name: string; readonly width: number }): string => `${name}-${String(width)}.webp`

interface ConceptLoopProps {
  readonly className?: string
  readonly isDecorative?: boolean
  readonly label: string
  readonly name: Exclude<LandingVideoId, "course-tour">
  readonly offsetSeconds?: number
  readonly preloadMedia?: string
  readonly sizes: string
}

export const ConceptLoop = ({
  className,
  isDecorative = false,
  label,
  name,
  offsetSeconds = 0,
  preloadMedia,
  sizes,
}: ConceptLoopProps): JSX.Element => {
  const [hasPlayed, setHasPlayed] = useState(false)

  const locale = getCurrentLocale()
  const media = (file: string): string => zod.string().parse(LOOP_MEDIA[`./${locale}/${file}`])
  const poster = media(`${name}.webp`)
  const { height, width } = LANDING_VIDEO_SIZES[name]
  const posterSrcSet = [
    ...LANDING_VIDEO_POSTER_WIDTHS[name].map(
      (posterWidth) => `${media(sizedPosterFile({ name, width: posterWidth }))} ${String(posterWidth)}w`,
    ),
    `${poster} ${String(width)}w`,
  ].join(", ")

  const isAboveTheFold = preloadMedia !== undefined

  if (isAboveTheFold) {
    preload(poster, { as: "image", fetchPriority: "high", imageSizes: sizes, imageSrcSet: posterSrcSet, media: preloadMedia })
  }

  const observeVideo = useCallback(
    (video: HTMLVideoElement | null): (() => void) | undefined => {
      if (!video || globalThis.matchMedia(REDUCED_MOTION_QUERY).matches) {
        return
      }

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting !== true) {
            video.pause()

            return
          }

          play({ offsetSeconds, video })
        },
        { threshold: VISIBLE_FRACTION },
      )
      observer.observe(video)

      return () => {
        observer.disconnect()
      }
    },
    [offsetSeconds],
  )

  return (
    <div className={cn("relative block w-full", className)}>
      <video
        ref={observeVideo}
        {...(isDecorative && DECORATIVE)}
        aria-label={label}
        className="block h-auto w-full"
        disablePictureInPicture
        height={height}
        loop
        muted
        onError={() => {
          setHasPlayed(false)
        }}
        onPlaying={() => {
          setHasPlayed(true)
        }}
        playsInline
        preload="none"
        tabIndex={-1}
        width={width}
      >
        <source src={media(`${name}.webm`)} type="video/webm" />
      </video>
      <img
        alt={label}
        aria-hidden
        className={cn("pointer-events-none absolute inset-0 size-full", { invisible: hasPlayed })}
        decoding="async"
        height={height}
        loading={isAboveTheFold ? "eager" : "lazy"}
        sizes={isAboveTheFold ? sizes : `auto, ${sizes}`}
        src={poster}
        srcSet={posterSrcSet}
        width={width}
      />
    </div>
  )
}
