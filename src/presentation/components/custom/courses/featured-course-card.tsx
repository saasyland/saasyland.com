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

export const FeaturedCourseCard = ({ course }: { readonly course: Course["catalogueCourse"] }): JSX.Element => (
  <HighlightItem className={cn(COURSE_CARD_CLASSES.CARD, "md:col-span-2")} id={course.id}>
    <HighlightContent className="h-full">
      <Link
        className={cn(COURSE_CARD_CLASSES.LINK, "flex-col lg:grid lg:grid-cols-[1.4fr_1fr]")}
        params={{ course: course.slug }}
        to={ROUTES.COURSES.COURSE}
      >
        <div className="relative overflow-hidden mask-[linear-gradient(to_top,rgb(0_0_0/0.3),black_50%)] lg:mask-[linear-gradient(to_right,black_50%,transparent)]">
          <CourseCover
            aria-hidden
            className={COURSE_CARD_CLASSES.COVER}
            course={course}
            isPriority
            sizes="(min-width: 80rem) 44rem, (min-width: 64rem) 56vw, calc(100vw - 3rem)"
          />
        </div>
        <div className="flex flex-col p-7 md:p-10">
          <CourseBadges course={course} />
          <h2 className="mt-6 text-headline-peak text-balance text-foreground">{course.title}</h2>
          <p className="mt-4 max-w-[52ch] text-body text-pretty text-muted-foreground">{course.summary}</p>
          <CourseFacts className="mt-6" course={course} />
          <CourseCardProgress course={course} />
          <div className="mt-auto pt-8">
            <CourseCardAction />
          </div>
        </div>
      </Link>
    </HighlightContent>
  </HighlightItem>
)
