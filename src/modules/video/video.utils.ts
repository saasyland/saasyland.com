import type { QueryClient } from "@tanstack/react-query"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { VIDEO_QUERY_KEYS } from "~/src/modules/video/video.constants"

export const refreshVideoLibrary = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL }),
    queryClient.invalidateQueries({ queryKey: VIDEO_QUERY_KEYS.ALL }),
  ])
