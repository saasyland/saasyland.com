import type { LandingVideoCourse } from "../../../../src/data/landing-videos"

import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"
import { tourChapters } from "../../lib/course-tour"
import { Label } from "./label"
import { LessonRow } from "./lesson-row"

interface CurriculumProps extends ComponentProps<"div"> {
  readonly active: number
  readonly course: LandingVideoCourse
  readonly focus: number
  readonly focused: number
  readonly isCompact?: boolean
}

export function Curriculum({ active, className, course, focus, focused, isCompact = false, ...props }: Readonly<CurriculumProps>) {
  const chapters = tourChapters(course)
  const lessons = chapters.flatMap((chapter) => chapter.lessons)

  return (
    <div className={cn("flex flex-col gap-6.5", { "gap-4": isCompact }, className)} {...props}>
      {chapters.map((chapter) => (
        <div key={chapter.title}>
          <Label>{chapter.title}</Label>
          <div className="mt-2.5 border-t border-hairline">
            {chapter.lessons.map((lesson) => {
              const index = lessons.indexOf(lesson)

              return (
                <LessonRow
                  focus={index === focused ? focus : 0}
                  index={index}
                  isActive={index === active}
                  isCompact={isCompact}
                  key={lesson.title}
                  lesson={lesson}
                />
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
