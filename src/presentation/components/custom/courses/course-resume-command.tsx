import type { JSX } from "react"

import { linkOptions } from "@tanstack/react-router"
import { Play } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"

import { PaletteLink } from "~/src/presentation/components/custom/command-palette/palette-link"

import { ROUTES } from "~/src/routes"

interface CourseResumeCommandProps {
  readonly course: Course["currentCourse"]
  readonly lesson: NonNullable<Course["currentCourse"]["next"]>
}

export const CourseResumeCommand = ({ course, lesson }: CourseResumeCommandProps): JSX.Element => {
  const t = useTranslations("components.custom.course-commands")

  return (
    <PaletteLink
      entry={{ detail: lesson.title, icon: Play, title: t("resume", { course: course.title }) }}
      id="resume"
      link={linkOptions({ params: { course: course.slug, lesson: lesson.slug }, to: ROUTES.COURSES.LESSON })}
    />
  )
}
