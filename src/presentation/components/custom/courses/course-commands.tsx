import type { JSX } from "react"

import { useQuery } from "@tanstack/react-query"
import { linkOptions } from "@tanstack/react-router"
import { GraduationCap, Play } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import type { Course } from "~/src/modules/course/course.types"
import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"

import { CommandGroup } from "~/src/presentation/components/shadcn/command"

import { PaletteItem, usePaletteNavigation } from "~/src/presentation/components/custom/command-palette"
import { lastOpenedCourse } from "~/src/presentation/components/custom/courses/courses-pending"

const courseTarget = (slug: string) => linkOptions({ params: { course: slug }, to: "/courses/$course" })

interface ResumeCommandProps {
  readonly course: Course["currentCourse"]
  readonly lesson: NonNullable<Course["currentCourse"]["next"]>
  readonly onClose: () => void
}

const ResumeCommand = ({ course, lesson, onClose }: ResumeCommandProps): JSX.Element => {
  const t = useTranslations("components.custom.course-commands")
  const { open, preload } = usePaletteNavigation(onClose)
  const target = linkOptions({ params: { course: course.slug, lesson: lesson.slug }, to: "/courses/$course/$lesson" })

  return (
    <PaletteItem
      entry={{ detail: lesson.title, icon: Play, title: t("resume", { course: course.title }) }}
      id="resume"
      onAction={() => {
        open(target)
      }}
      onPreload={() => {
        preload(target)
      }}
    />
  )
}

export const CourseCommands = ({ onClose }: { readonly onClose: () => void }): JSX.Element | undefined => {
  const t = useTranslations("components.custom.course-commands")
  const { open, preload } = usePaletteNavigation(onClose)

  const courses = useQuery(currentCoursesQuery({ locale: getCurrentLocale() })).data?.courses ?? []
  const resumed = lastOpenedCourse(courses)

  if (courses.length === 0) {
    return
  }

  return (
    <CommandGroup className="p-0 pb-2 last:pb-0" heading={t("courses")} id="courses">
      {resumed?.course.next && <ResumeCommand course={resumed.course} lesson={resumed.course.next} onClose={onClose} />}
      {courses.map((course) => (
        <PaletteItem
          entry={{ detail: course.summary, icon: GraduationCap, title: course.title }}
          id={`course:${course.slug}`}
          key={course.slug}
          onAction={() => {
            open(courseTarget(course.slug))
          }}
          onPreload={() => {
            preload(courseTarget(course.slug))
          }}
        />
      ))}
    </CommandGroup>
  )
}
