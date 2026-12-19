import { type JSX, useId, useState } from "react"

import { Play } from "lucide-react"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { LANDING_VIDEO_SIZES } from "~/src/data/landing-videos"

import { cn } from "~/src/lib/cn"
import { landingMedia, landingPosterSrcSet, takeOverVideo } from "~/src/lib/landing-media"

const TOUR = LANDING_VIDEO_SIZES["course-tour"]

const TOUR_SIZES =
  "(min-width: 80rem) calc((80rem - 12.5rem - 2px) * 1.35 / 2.35), (min-width: 64rem) calc((100vw - 12.5rem - 2px) * 1.35 / 2.35), (min-width: 48rem) calc(100vw - 9.5rem - 2px), calc(100vw - 6.5rem - 2px)"

export const CourseTour = (): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass.tour")
  const locale = getCurrentLocale()
  const bodyId = useId()
  const [isStarted, setIsStarted] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)

  return (
    <>
      <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-card">
        {isStarted && (
          <video
            ref={takeOverVideo}
            aria-describedby={bodyId}
            aria-label={t("label")}
            autoPlay
            className="absolute inset-0 size-full"
            controls
            height={TOUR.height}
            muted
            onPlaying={() => {
              setIsPlaying(true)
            }}
            playsInline
            width={TOUR.width}
          >
            <source src={landingMedia({ file: "course-tour.webm", locale })} type="video/webm" />
            <source src={landingMedia({ file: "course-tour.mp4", locale })} type="video/mp4" />
          </video>
        )}
        <picture className={cn("pointer-events-none absolute inset-0", { invisible: isPlaying })}>
          <source sizes={TOUR_SIZES} srcSet={landingPosterSrcSet({ format: "avif", locale, name: "course-tour" })} type="image/avif" />
          <img
            alt={t("label")}
            aria-hidden
            className="size-full"
            decoding="async"
            height={TOUR.height}
            loading="lazy"
            sizes={TOUR_SIZES}
            src={landingMedia({ file: "course-tour.webp", locale })}
            srcSet={landingPosterSrcSet({ format: "webp", locale, name: "course-tour" })}
            width={TOUR.width}
          />
        </picture>
        {!isStarted && (
          <Button
            className="group absolute inset-0 flex cursor-pointer items-center justify-center data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-ring"
            onPress={() => {
              setIsStarted(true)
            }}
          >
            <span className="flex size-12 items-center justify-center rounded-full border border-ring/50 bg-background/72 shadow-[0_8px_24px_-8px_oklch(0_0_0/0.6)] backdrop-blur-sm transition-[scale,background-color] duration-300 ease-exp group-hover:scale-106 group-hover:bg-background/86 motion-reduce:transition-none md:size-16">
              <Play aria-hidden className="size-4 translate-x-0.5 fill-current text-ring md:size-5" strokeWidth={0} />
            </span>
            <span className="sr-only">{t("play")}</span>
          </Button>
        )}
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
