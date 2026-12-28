import type { JSX } from "react"

import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { isPlayable } from "~/src/modules/lesson/lesson.utils"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"
import { LessonPlayer } from "~/src/presentation/components/custom/courses/lesson-player"
import { LessonRecording } from "~/src/presentation/components/custom/courses/lesson-recording"
import { LockedLesson } from "~/src/presentation/components/custom/courses/locked-lesson"

export const LessonStage = (): JSX.Element | undefined => {
  const { course, lesson } = useLessonPage()

  if (isPlayable(lesson)) {
    return <LessonPlayer key={lesson.id} />
  }

  if (lesson.format === LESSON.FORMAT.TEXT && !lesson.locked) {
    return
  }

  return (
    <div className="relative isolate flex min-h-72 w-full items-center justify-center overflow-clip rounded-lg border border-border bg-background py-10 sm:aspect-video sm:min-h-auto">
      <CourseCover
        aria-hidden
        className="absolute inset-0 -z-20 size-full scale-110 opacity-40 blur-md"
        course={course}
        isPriority
        sizes="(min-width: 64rem) 30vw, 60vw"
      />
      <span aria-hidden className="absolute inset-0 -z-10 bg-radial from-background/50 to-background/95 to-75%" />
      {lesson.recording ? <LessonRecording /> : <LockedLesson />}
    </div>
  )
}
