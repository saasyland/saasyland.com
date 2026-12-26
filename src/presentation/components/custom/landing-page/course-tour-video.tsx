import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { LANDING_VIDEO_SIZES } from "~/src/data/landing-videos"

import { landingMedia, takeOverVideo } from "~/src/lib/landing/landing-media"

export const CourseTourVideo = ({ className, ...props }: ComponentProps<"video">): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass.tour")
  const locale = getCurrentLocale()
  const { height, width } = LANDING_VIDEO_SIZES["course-tour"]

  return (
    <video
      ref={takeOverVideo}
      aria-label={t("label")}
      autoPlay
      className={cn("absolute inset-0 size-full", className)}
      controls
      height={height}
      muted
      playsInline
      width={width}
      {...props}
    >
      <source src={landingMedia({ file: "course-tour.webm", locale })} type="video/webm" />
      <source src={landingMedia({ file: "course-tour.mp4", locale })} type="video/mp4" />
    </video>
  )
}
