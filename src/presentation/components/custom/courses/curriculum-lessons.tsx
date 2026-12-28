import type { JSX } from "react"

import { Link } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { Course } from "~/src/modules/course/course.types"
import { courseLessons } from "~/src/modules/course/course.utils"

import { CurriculumLessonIcon } from "~/src/presentation/components/custom/courses/curriculum-lesson-icon"
import { CurriculumLessonLock } from "~/src/presentation/components/custom/courses/curriculum-lesson-lock"
import { LessonMeta } from "~/src/presentation/components/custom/courses/lesson-meta"
import { LessonNumber } from "~/src/presentation/components/custom/courses/lesson-number"

import { CURRICULUM_CLASSES } from "~/src/presentation/styles/classes/courses"

import { ROUTES } from "~/src/routes"

interface CurriculumLessonsProps {
  readonly compact: boolean
  readonly lessons: readonly Course["pageLesson"][]
  readonly page: Course["page"]
}

export const CurriculumLessons = ({ compact, lessons, page }: CurriculumLessonsProps): JSX.Element => {
  const sequence = courseLessons(page)

  return (
    <ol className="@container flex flex-col">
      {lessons.map((lesson) => (
        <li className="border-t border-border first:border-t-0" key={lesson.id}>
          <Link
            activeOptions={{ exact: true }}
            className={cn(
              "group rounded-md px-3 text-body-sm no-underline transition-colors duration-200 ease-exp hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring data-[status=active]:bg-ring/10",
              {
                [CURRICULUM_CLASSES.COMPACT_ROW]: compact,
                [CURRICULUM_CLASSES.ROW]: !compact,
                "py-2.5": compact,
                "py-3.5": !compact,
              },
            )}
            params={{ course: page.course.slug, lesson: lesson.slug }}
            to={ROUTES.COURSES.LESSON}
          >
            <span className={CURRICULUM_CLASSES.MARK} data-slot="lesson-icon">
              <CurriculumLessonIcon lesson={lesson} />
            </span>
            {!compact && <LessonNumber lessons={sequence} slug={lesson.slug} />}
            <span
              className={cn(
                CURRICULUM_CLASSES.TITLE_COLUMN,
                "text-pretty text-foreground transition-colors group-data-[status=active]:font-medium group-data-[status=active]:text-ring",
                { "font-medium": !compact },
              )}
              data-slot="lesson-title"
            >
              {lesson.title}
            </span>
            <span className={cn(CURRICULUM_CLASSES.END_COLUMN, CURRICULUM_CLASSES.MARK, "w-3")} data-slot="lesson-lock">
              <CurriculumLessonLock lesson={lesson} />
            </span>
            <LessonMeta
              className={cn(CURRICULUM_CLASSES.TITLE_COLUMN, {
                "mt-1": compact,
                "mt-2 @max-md:flex-col @max-md:items-start": !compact,
              })}
              compact={compact}
              lesson={lesson}
            />
          </Link>
        </li>
      ))}
    </ol>
  )
}
