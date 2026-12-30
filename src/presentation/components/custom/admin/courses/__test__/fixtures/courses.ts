import { MutationObserver, type QueryClient } from "@tanstack/react-query"
import { vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { courseProgressQuery } from "~/src/modules/lesson-progress/use-cases/get-course-progress"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { getVideosQuery } from "~/src/modules/video/use-cases/get-videos"

const COURSE_UPDATED_AT = new Date("2026-11-01T12:00:00Z")

export const PUBLISHED_COURSE: Course["select"] = {
  cover: null,
  createdAt: COURSE_UPDATED_AT,
  icon: COURSE.ICON.ROCKET,
  id: "01960000-0000-7000-8000-00000000c001",
  kind: COURSE.KIND.COURSE,
  level: COURSE.LEVEL.BEGINNER,
  outcomes: {},
  position: 1,
  prerequisites: {},
  slug: "the-walkthrough",
  status: COURSE.STATUS.PUBLISHED,
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "How it works." },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "The walkthrough" },
  updatedAt: COURSE_UPDATED_AT,
}

export const COURSE_EDITOR_EVENT = {
  CHANGE_SAVED: "curriculum change saved",
  REFETCHED: "course refetched",
  WRITTEN: "other change saved",
} as const

export const seedCoursesQueries = (queryClient: QueryClient): void => {
  queryClient.setQueryData(courseProgressQuery.queryKey, { learners: 0, rows: [] })
  queryClient.setQueryData(getVideosQuery.queryKey, { rows: [], total: 0 })

  for (const period of TIME_SERIES.PERIODS) {
    queryClient.setQueryData(newLearnersQuery({ period }).queryKey, { current: 0, previous: 0 })
  }
}

export const holdCourseEditorChange = (queryClient: QueryClient) => {
  const events: (typeof COURSE_EDITOR_EVENT)[keyof typeof COURSE_EDITOR_EVENT][] = []
  const { promise, resolve } = Promise.withResolvers<void>()
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(() => {
    events.push(COURSE_EDITOR_EVENT.REFETCHED)

    return Promise.resolve()
  })
  const saved = new MutationObserver(
    queryClient,
    courseEditorMutation<void, void, void>({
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
