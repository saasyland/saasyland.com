import type { JSX } from "react"

import { useQuery } from "@tanstack/react-query"
import { linkOptions } from "@tanstack/react-router"
import { GraduationCap } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { lastOpenedCourse } from "~/src/modules/course/course.utils"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

import { PaletteGroup } from "~/src/presentation/components/custom/command-palette/palette-group"
import { PaletteLink } from "~/src/presentation/components/custom/command-palette/palette-link"
import { CourseResumeCommand } from "~/src/presentation/components/custom/courses/course-resume-command"

import { ROUTES } from "~/src/routes"

export const CourseCommands = (): JSX.Element | undefined => {
  const t = useTranslations("components.custom.course-commands")
  const courses = useQuery(currentCoursesQuery({ locale: getCurrentLocale() })).data?.courses ?? []
  const resumed = lastOpenedCourse(courses)

  if (courses.length === 0) {
    return
  }

  return (
    <PaletteGroup heading={t("courses")} id="courses">
      {resumed?.course.next && <CourseResumeCommand course={resumed.course} lesson={resumed.course.next} />}
      {courses.map((course) => (
        <PaletteLink
          entry={{ detail: course.summary, icon: GraduationCap, title: course.title }}
          id={`course:${course.slug}`}
          key={course.slug}
          link={linkOptions({ params: { course: course.slug }, to: ROUTES.COURSES.COURSE })}
        />
      ))}
    </PaletteGroup>
  )
}
