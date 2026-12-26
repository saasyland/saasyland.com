import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { Course } from "~/src/modules/course/course.types"

import { Badge } from "~/src/presentation/components/shadcn/badge"

interface CourseBadgesProps extends Omit<ComponentProps<"p">, "children"> {
  readonly course: Pick<Course["catalogueCourse"], "kind" | "level">
}

export const CourseBadges = ({ className, course, ...props }: CourseBadgesProps): JSX.Element => {
  const t = useTranslations("pages.courses")

  return (
    <p className={cn("flex flex-wrap gap-2", className)} {...props}>
      <Badge variant="accent">{t(`kinds.${course.kind}`)}</Badge>
      <Badge>{t(`levels.${course.level}`)}</Badge>
    </p>
  )
}
