import { useRef } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { LESSON_PROGRESS_QUERY_KEYS, LESSON_PROGRESS_SAVE_INTERVAL_MS } from "~/src/modules/lesson-progress/lesson-progress.constants"
import { saveLessonProgressMutation } from "~/src/modules/lesson-progress/use-cases/save-lesson-progress"
import { LESSON_QUERY_KEYS } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

interface LessonProgressOptions {
  readonly enabled: boolean
  readonly lessonId: Lesson["select"]["id"]
}

const positionMsAt = (seconds: number): number => Math.round(seconds * MILLISECONDS_PER_SECOND)

export const useLessonProgress = ({ enabled, lessonId }: LessonProgressOptions) => {
  const queryClient = useQueryClient()
  const lastSavedAt = useRef(0)

  const { mutate } = useMutation({
    ...saveLessonProgressMutation,

    onSuccess: async ({ completed }) => {
      await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.CURRENT })
      if (completed) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.DETAIL }),
          queryClient.invalidateQueries({ queryKey: LESSON_QUERY_KEYS.DETAIL }),
          queryClient.invalidateQueries({ queryKey: LESSON_PROGRESS_QUERY_KEYS.COMPLETED_LESSONS }),
        ])
      }
    },
  })

  const onProgress = (seconds: number): void => {
    const now = Date.now()

    if (enabled && now - lastSavedAt.current >= LESSON_PROGRESS_SAVE_INTERVAL_MS) {
      lastSavedAt.current = now
      mutate({ completed: false, lessonId, positionMs: positionMsAt(seconds) })
    }
  }

  const onPause = (seconds: number): void => {
    if (enabled) {
      lastSavedAt.current = Date.now()
      mutate({ completed: false, lessonId, positionMs: positionMsAt(seconds) })
    }
  }

  const onComplete = (): void => {
    if (enabled) {
      mutate({ completed: true, lessonId, positionMs: 0 })
    }
  }

  return { onComplete, onPause, onProgress }
}
