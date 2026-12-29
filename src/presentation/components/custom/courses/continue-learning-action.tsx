import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"

import { ROUTES } from "~/src/routes"

interface ContinueLearningActionProps {
  readonly course: Pick<Course["currentCourse"], "next" | "slug">
}

export const ContinueLearningAction = ({ course }: ContinueLearningActionProps): JSX.Element => {
  const t = useTranslations("components.custom.continue-learning")

  if (course.next) {
    return (
      <LinkButton params={{ course: course.slug, lesson: course.next.slug }} size="sm" to={ROUTES.COURSES.LESSON}>
        {t("resume")}
      </LinkButton>
    )
  }

  return (
    <LinkButton params={{ course: course.slug }} size="sm" to={ROUTES.COURSES.COURSE} variant="outline">
      {t("review")}
    </LinkButton>
  )
}
