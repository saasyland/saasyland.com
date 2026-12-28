import { type JSX, useId, useState } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { LANDING_VIDEOS } from "~/src/modules/_core/constants/landing-videos"

import { landingMedia, landingPosterSrcSet } from "~/src/lib/landing/landing-media"

import { CourseTourPlayButton } from "~/src/presentation/components/custom/landing-page/course-tour-play-button"
import { CourseTourVideo } from "~/src/presentation/components/custom/landing-page/course-tour-video"

const TOUR = LANDING_VIDEOS.SIZES["course-tour"]

const TOUR_SIZES =
  "(min-width: 80rem) calc((80rem - 12.5rem - 2px) * 1.35 / 2.35), (min-width: 64rem) calc((100vw - 12.5rem - 2px) * 1.35 / 2.35), (min-width: 48rem) calc(100vw - 9.5rem - 2px), calc(100vw - 6.5rem - 2px)"

export const CourseTour = (): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass.tour")
  const locale = getCurrentLocale()
  const bodyId = useId()
  const [isStarted, setIsStarted] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)

  const start = (): void => {
    setIsStarted(true)
  }

  const uncover = (): void => {
    setIsPlaying(true)
  }

  return (
    <>
      <div className="relative isolate aspect-video w-full overflow-hidden rounded-lg border border-border bg-card">
        <picture className={cn("pointer-events-none absolute inset-0 z-1", { invisible: isPlaying })}>
          <source
            sizes={TOUR_SIZES}
            srcSet={landingPosterSrcSet({ format: LANDING_VIDEOS.POSTER_FORMAT.AVIF, locale, name: "course-tour" })}
            type="image/avif"
          />
          <img
            alt={t("label")}
            aria-hidden
            className="size-full"
            decoding="async"
            height={TOUR.height}
            loading="lazy"
            sizes={TOUR_SIZES}
            src={landingMedia({ file: "course-tour.webp", locale })}
            srcSet={landingPosterSrcSet({ format: LANDING_VIDEOS.POSTER_FORMAT.WEBP, locale, name: "course-tour" })}
            width={TOUR.width}
          />
        </picture>
        {isStarted ? <CourseTourVideo aria-describedby={bodyId} onPlaying={uncover} /> : <CourseTourPlayButton onPress={start} />}
      </div>
      <div className="min-w-0">
        <p className="text-title text-balance text-foreground">{t("title")}</p>
        <p className="mt-2 max-w-[46ch] text-body-sm text-pretty text-muted-foreground" id={bodyId}>
          {t("body")}
        </p>
      </div>
    </>
  )
}
