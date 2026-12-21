import type { ComponentProps, JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/lib/cn"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/components/custom/landing-page/components/course-showcase-styles"

interface MoreLessonsProps extends Pick<ComponentProps<"a">, "className"> {
  readonly count: number
  readonly slug: string
}

export const MoreLessons = ({ className, count, slug }: MoreLessonsProps): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass")

  return (
    <Link
      className={cn(COURSE_SHOWCASE_CLASSES.LINK, COURSE_SHOWCASE_CLASSES.MORE, "text-muted-foreground hover:text-foreground", className)}
      params={{ course: slug }}
      to="/courses/$course"
    >
      {t("more", { count })}
    </Link>
  )
}
