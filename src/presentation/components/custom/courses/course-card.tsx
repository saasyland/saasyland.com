import type { JSX } from "react"

import { Link } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { Course } from "~/src/modules/course/course.types"

import { CourseBadges } from "~/src/presentation/components/custom/courses/course-badges"
import { CourseCardAction } from "~/src/presentation/components/custom/courses/course-card-action"
import { CourseCardProgress } from "~/src/presentation/components/custom/courses/course-card-progress"
import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"
import { CourseFacts } from "~/src/presentation/components/custom/courses/course-facts"
import { HighlightContent } from "~/src/presentation/components/custom/highlight/highlight-content"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"

import { COURSE_CARD_CLASSES } from "~/src/presentation/styles/classes/courses"

import { ROUTES } from "~/src/routes"

export const CourseCard = ({ course }: { readonly course: Course["catalogueCourse"] }): JSX.Element => (
  <HighlightItem className={COURSE_CARD_CLASSES.CARD} id={course.id}>
    <HighlightContent className="h-full">
      <Link className={cn(COURSE_CARD_CLASSES.LINK, "flex-col")} params={{ course: course.slug }} to={ROUTES.COURSES.COURSE}>
        <div className="relative overflow-hidden border-b border-border">
          <CourseCover
            aria-hidden
            className={COURSE_CARD_CLASSES.COVER}
            course={course}
            sizes="(min-width: 80rem) 37rem, (min-width: 48rem) calc(50vw - 3.5rem), calc(100vw - 3rem)"
          />
          <CourseBadges className="absolute bottom-4 left-4 gap-1 rounded-lg bg-background/85 p-1 backdrop-blur-sm" course={course} />
        </div>
        <div className="flex flex-1 flex-col p-6 md:p-8">
          <h2 className="text-headline-support text-balance text-foreground">{course.title}</h2>
          <p className="mt-3 line-clamp-3 max-w-[60ch] text-body text-pretty text-muted-foreground">{course.summary}</p>
          <CourseFacts className="mt-6" course={course} />
          <CourseCardProgress course={course} />
          <div className="mt-auto pt-6">
            <CourseCardAction />
          </div>
        </div>
      </Link>
    </HighlightContent>
  </HighlightItem>
)
