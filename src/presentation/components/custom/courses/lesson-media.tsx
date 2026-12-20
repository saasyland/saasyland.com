import type { JSX, PropsWithChildren } from "react"

import { useQuery } from "@tanstack/react-query"
import { VideoPlayer as Player } from "@videojs/react/video"

import { isPlayable } from "~/src/modules/course/course.utils"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { useLessonPage } from "~/src/hooks/use-lesson-page"

export const LessonMedia = ({ children }: PropsWithChildren): JSX.Element => {
  const { course, lesson } = useLessonPage()

  const { data } = useQuery({
    ...lessonPlaybackQuery({ courseSlug: course.slug, lessonSlug: lesson.slug }),
    enabled: isPlayable(lesson),
  })

  return (
    <Player poster={data?.poster} title={lesson.title}>
      {children}
    </Player>
  )
}
