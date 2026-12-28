import type { Remotion } from "../../remotion.types"

import type { LandingVideos } from "../../../../src/modules/_core/types/landing-videos"
import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"
import { Eyebrow } from "./eyebrow"
import { LessonRow } from "./lesson-row"

interface CurriculumProps extends ComponentProps<"div"> {
  readonly active: Remotion["lesson"] | false
  readonly course: LandingVideos["course"]
  readonly focus: number
  readonly focused: Remotion["lesson"]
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
