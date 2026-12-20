import type { LandingVideoCourse } from "../../../../src/data/landing-videos"

import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"
import type { Lesson } from "../../lib/course-tour"
import { Eyebrow } from "./eyebrow"
import { LessonRow } from "./lesson-row"

interface CurriculumProps extends ComponentProps<"div"> {
  readonly active: Lesson | false
  readonly course: LandingVideoCourse
  readonly focus: number
  readonly focused: Lesson
  readonly isCompact?: boolean
}

export function Curriculum({ active, className, course, focus, focused, isCompact = false, ...props }: Readonly<CurriculumProps>) {
  const lessons = course.chapters.flatMap((chapter) => chapter.lessons)

  return (
    <div className={cn("flex flex-col gap-6.5", { "gap-4": isCompact }, className)} {...props}>
      {course.chapters.map((chapter) => (
        <div key={chapter.title}>
          <Eyebrow>{chapter.title}</Eyebrow>
          <div className="mt-2.5 border-t border-hairline">
            {chapter.lessons.map((lesson) => (
              <LessonRow
                focus={lesson === focused ? focus : 0}
                isActive={lesson === active}
                isCompact={isCompact}
                key={lesson.title}
                lesson={lesson}
                number={lessons.indexOf(lesson) + 1}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
