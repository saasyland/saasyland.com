import { type ComponentProps, type JSX, useCallback, useState } from "react"
import { preload } from "react-dom"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { LANDING_VIDEOS } from "~/src/modules/_core/constants/landing-videos"
import type { LandingVideos } from "~/src/modules/_core/types/landing-videos"

import { landingMedia, landingPosterSrcSet, playWhileVisible } from "~/src/lib/landing/landing-media"

interface ConceptLoopProps extends ComponentProps<"div"> {
  readonly isDecorative?: boolean
  readonly label: string
  readonly name: Exclude<LandingVideos["id"], "course-tour">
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
  ...props
}: ConceptLoopProps): JSX.Element => {
  const [hasPlayed, setHasPlayed] = useState(false)

  const locale = getCurrentLocale()
  const poster = landingMedia({ file: `${name}.webp`, locale })
  const posterSrcSet = landingPosterSrcSet({ format: LANDING_VIDEOS.POSTER_FORMAT.WEBP, locale, name })
  const { height, width } = LANDING_VIDEOS.SIZES[name]
  const isAboveTheFold = Boolean(preloadMedia)

  if (isAboveTheFold) {
    preload(poster, { as: "image", fetchPriority: "high", imageSizes: sizes, imageSrcSet: posterSrcSet, media: preloadMedia })
  }

  const observeVideo = useCallback((video: HTMLVideoElement) => playWhileVisible({ offsetSeconds, video }), [offsetSeconds])

  return (
    <div className={cn("relative block w-full", className)} {...props}>
      <video
        ref={observeVideo}
        {...(isDecorative && { "aria-hidden": true })}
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
        <source src={landingMedia({ file: `${name}.webm`, locale })} type="video/webm" />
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
