import { MutationObserver, type QueryClient } from "@tanstack/react-query"
import { vi } from "vite-plus/test"

import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { getVideosQuery } from "~/src/modules/video/use-cases/get-videos"

export const COURSE_EDITOR_EVENT = {
  CHANGE_SAVED: "curriculum change saved",
  REFETCHED: "course refetched",
  WRITTEN: "other change saved",
} as const

type CourseEditorEvent = (typeof COURSE_EDITOR_EVENT)[keyof typeof COURSE_EDITOR_EVENT]

export const seedCoursesQueries = (queryClient: QueryClient): void => {
  queryClient.setQueryData(courseProgressQuery.queryKey, { learners: 0, rows: [] })
  queryClient.setQueryData(newLearnersQuery().queryKey, { current: 0, previous: 0 })
  queryClient.setQueryData(getVideosQuery.queryKey, { rows: [], total: 0 })
}

export const holdCourseEditorChange = (queryClient: QueryClient) => {
  const events: CourseEditorEvent[] = []
  const { promise, resolve } = Promise.withResolvers<void>()
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(() => {
    events.push(COURSE_EDITOR_EVENT.REFETCHED)

    return Promise.resolve()
  })
  const saved = new MutationObserver(
    queryClient,
    courseEditorMutation<void, void>({
      mutationFn: async () => {
        await promise
        events.push(COURSE_EDITOR_EVENT.CHANGE_SAVED)
      },

      queryClient,
    }),
  ).mutate()

  return {
    events,

    release: async (): Promise<void> => {
      resolve()
      await saved
    },
  }
}
