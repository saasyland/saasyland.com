import type { ComponentProps, JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { Course } from "~/src/modules/course/course.types"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/styles/classes/landing-page"

import { ROUTES } from "~/src/routes"

interface MoreLessonsProps extends Pick<ComponentProps<"a">, "className"> {
  readonly count: number
  readonly slug: Course["select"]["slug"]
}

export const MoreLessons = ({ className, count, slug }: MoreLessonsProps): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass")

  return (
    <Link
      className={cn(COURSE_SHOWCASE_CLASSES.LINK, COURSE_SHOWCASE_CLASSES.MORE, "text-muted-foreground hover:text-foreground", className)}
      params={{ course: slug }}
      to={ROUTES.COURSES.COURSE}
    >
      {t("more", { count })}
    </Link>
  )
}
