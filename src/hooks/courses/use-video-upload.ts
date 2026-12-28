import { useSyncExternalStore } from "react"

import { useQueryClient } from "@tanstack/react-query"

import type { Lesson } from "~/src/modules/lesson/lesson.types"
import {
  cancelLessonVideoUpload,
  localVideoUpload,
  subscribeToUploads,
  uploadLessonVideo,
} from "~/src/modules/video-upload/video-upload.transfer"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"

export const useVideoUpload = (lessonId: Lesson["select"]["id"]) => {
  const queryClient = useQueryClient()

  const read = () => localVideoUpload(lessonId)
  const upload = useSyncExternalStore(subscribeToUploads, read, read)

  return {
    cancel: (uploadId?: VideoUpload["select"]["id"]) =>
      cancelLessonVideoUpload({ lessonId, queryClient, uploadId: upload?.uploadId ?? uploadId }),

    start: (file: File) => uploadLessonVideo({ file, lessonId, queryClient }),
    upload,
  }
}
