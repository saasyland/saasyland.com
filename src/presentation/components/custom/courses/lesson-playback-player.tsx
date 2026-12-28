import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { TIME } from "~/src/modules/_core/constants/time"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"
import { useLessonProgress } from "~/src/hooks/courses/use-lesson-progress"

import { RecordingPlayer } from "~/src/presentation/components/custom/courses/recording-player"

export const LessonPlaybackPlayer = (): JSX.Element => {
  const { course, lesson, viewer } = useLessonPage()

  const playback = useSuspenseQuery(lessonPlaybackQuery({ courseSlug: course.slug, lessonSlug: lesson.slug })).data
  const { onComplete, onPause, onProgress } = useLessonProgress({ enabled: viewer.signedIn, lessonId: lesson.id })

  return (
    <RecordingPlayer
      onEnded={onComplete}
      onPause={onPause}
      onProgress={onProgress}
      playback={playback}
      sizes="(min-width: 80rem) 52rem, (min-width: 64rem) calc(100vw - 30rem), calc(100vw - 3rem)"
      startAt={lesson.positionMs / TIME.MILLISECONDS_PER_SECOND}
      title={lesson.title}
    />
  )
}
