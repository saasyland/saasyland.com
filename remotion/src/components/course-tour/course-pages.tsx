import { useTranslations } from "use-intl/react"

import type { VideoProps } from "../../props"
import { CourseLayer } from "./course-layer"
import { LessonLayer } from "./lesson-layer"
import { PortraitLayer } from "./portrait-layer"

interface CoursePagesProps extends Pick<VideoProps, "course"> {
  readonly offerTier: string
}

export function CoursePages({ course, offerTier }: CoursePagesProps) {
  const t = useTranslations("components.custom.pricing")
  const offer = t(`tiers.${offerTier}.name`)

  return (
    <>
      <CourseLayer course={course} offer={offer} />
      <LessonLayer course={course} offer={offer} />
      <PortraitLayer />
    </>
  )
}
