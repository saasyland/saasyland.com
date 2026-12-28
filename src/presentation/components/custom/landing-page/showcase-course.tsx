import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { TEXT } from "~/src/modules/_core/constants/text"
import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

import { showcaseLessonItem, showcaseLessonList } from "~/src/lib/landing/showcase-lessons"

import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"
import { CourseFacts } from "~/src/presentation/components/custom/courses/course-facts"
import { LessonMeta } from "~/src/presentation/components/custom/courses/lesson-meta"
import { LessonNumber } from "~/src/presentation/components/custom/courses/lesson-number"
import { HighlightContent } from "~/src/presentation/components/custom/highlight/highlight-content"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"
import { LessonIcon } from "~/src/presentation/components/custom/landing-page/lesson-icon"
import { MoreLessons } from "~/src/presentation/components/custom/landing-page/more-lessons"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/styles/classes/landing-page"

import { ROUTES } from "~/src/routes"

export const ShowcaseCourse = ({ course }: { readonly course: Course["showcase"][number] }): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass")
  const more = course.lessonCount - course.lessons.length
  const phoneMore = course.lessonCount - Math.min(course.lessons.length, COURSE.SHOWCASE.PHONE_LESSONS)

  return (
    <HighlightItem className={COURSE_SHOWCASE_CLASSES.TILE} id={course.id}>
      <HighlightContent className={COURSE_SHOWCASE_CLASSES.TILE_CONTENT}>
        <div className={COURSE_SHOWCASE_CLASSES.HEADER}>
          <div className={cn(COURSE_SHOWCASE_CLASSES.THUMBNAIL, COURSE_SHOWCASE_CLASSES.COVER)}>
            <CourseCover aria-hidden className="size-full" course={course} sizes="7rem" />
          </div>
          <p className={cn(COURSE_SHOWCASE_CLASSES.KICKER, "text-muted-foreground uppercase")}>
            <span className="max-md:line-clamp-(--kicker-lines)">
              {t(`kinds.${course.kind}`)}
              {TEXT.SEPARATOR}
              {t(`levels.${course.level}`)}
            </span>
          </p>
          <h4 className={COURSE_SHOWCASE_CLASSES.TITLE}>
            <Link
              className={cn(COURSE_SHOWCASE_CLASSES.LINK, "text-foreground hover:text-ring max-md:line-clamp-(--title-lines)")}
              params={{ course: course.slug }}
              to={ROUTES.COURSES.COURSE}
            >
              {course.title}
            </Link>
          </h4>
          <CourseFacts
            className={COURSE_SHOWCASE_CLASSES.FACTS}
            course={{
              durationMs: course.durationMs,
              lessons: course.lessonCount,
              previews: course.previewCount,
              recorded: course.recordedCount,
            }}
          />
        </div>
        <ol className={showcaseLessonList(course.lessons.length)}>
          {course.lessons.map((lesson, index) => (
            <li className={showcaseLessonItem(index)} key={lesson.slug}>
              <Link
                className={cn(
                  COURSE_SHOWCASE_CLASSES.LESSON,
                  "transition-colors duration-200 ease-exp hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                )}
                params={{ course: course.slug, lesson: lesson.slug }}
                to={ROUTES.COURSES.LESSON}
              >
                <span className="flex h-lh items-center justify-center" data-slot="lesson-icon">
                  <LessonIcon lesson={lesson} />
                </span>
                <LessonNumber lessons={course.lessons} slug={lesson.slug} />
                <span
                  className="font-medium text-pretty text-foreground max-md:line-clamp-(--lesson-title-lines) max-md:wrap-break-word"
                  data-slot="lesson-title"
                >
                  {lesson.title}
                </span>{" "}
                <LessonMeta
                  className={cn(
                    "max-md:**:data-[slot=badge]:h-auto max-md:**:data-[slot=badge]:shrink max-md:**:data-[slot=badge]:py-[calc((--spacing(5)-1cap)/2)] max-md:**:data-[slot=badge]:leading-tight max-md:**:data-[slot=badge]:whitespace-normal",
                    COURSE_SHOWCASE_CLASSES.LESSON_META,
                    "@container flex-nowrap overflow-hidden @max-[19rem]:**:data-[slot=lesson-coming]:sr-only",
                  )}
                  lesson={lesson}
                />
              </Link>
            </li>
          ))}
        </ol>
        {more > 0 && <MoreLessons className={cn({ "max-md:hidden": phoneMore > more })} count={more} slug={course.slug} />}
        {phoneMore > more && <MoreLessons className="md:hidden" count={phoneMore} slug={course.slug} />}
      </HighlightContent>
    </HighlightItem>
  )
}
