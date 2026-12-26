import type { JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"

import { showcaseLessonItem, showcaseLessonList } from "~/src/lib/landing/showcase-lessons"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/styles/classes/landing-page"

export const ShowcaseCoursePending = (): JSX.Element => (
  <div className={COURSE_SHOWCASE_CLASSES.TILE}>
    <div className={COURSE_SHOWCASE_CLASSES.TILE_CONTENT}>
      <div className={COURSE_SHOWCASE_CLASSES.HEADER}>
        <Skeleton className={cn(COURSE_SHOWCASE_CLASSES.THUMBNAIL, COURSE_SHOWCASE_CLASSES.COVER)} />
        <div className={COURSE_SHOWCASE_CLASSES.KICKER}>
          <Skeleton className="h-lh w-3/4 scale-y-70" />
        </div>
        <div className={cn(COURSE_SHOWCASE_CLASSES.TITLE, "flex flex-col")}>
          <Skeleton className="h-lh w-2/3 scale-y-70" />
          <Skeleton className="h-lh w-1/3 scale-y-70 lg:hidden" />
        </div>
        <div className={COURSE_SHOWCASE_CLASSES.FACTS}>
          <Skeleton className="h-lh w-1/2 scale-y-70" />
        </div>
      </div>
      <div className={showcaseLessonList(COURSE_SHOWCASE.LESSONS)}>
        {Array.from({ length: COURSE_SHOWCASE.LESSONS }, (_, lesson) => (
          <div className={cn(showcaseLessonItem(lesson), COURSE_SHOWCASE_CLASSES.LESSON)} key={lesson}>
            <Skeleton className="h-lh w-3 scale-y-30 justify-self-center" />
            <Skeleton className="h-lh w-4 scale-y-70" />
            <Skeleton className="h-lh w-4/5 scale-y-70" />
            <Skeleton className={cn(COURSE_SHOWCASE_CLASSES.LESSON_META, "h-5.5 w-28 rounded-md")} />
          </div>
        ))}
      </div>
      <Skeleton className={cn(COURSE_SHOWCASE_CLASSES.MORE, "w-28 scale-y-70")} />
    </div>
  </div>
)
