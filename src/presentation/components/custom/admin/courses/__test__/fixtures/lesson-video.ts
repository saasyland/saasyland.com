import type { Course } from "~/src/modules/course/course.types"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { getVideosPageQuery } from "~/src/modules/video/use-cases/get-videos"
import { VIDEO } from "~/src/modules/video/video.constants"

import { present } from "~/src/lib/testing/lib/present"

import {
  EDITED_COURSE,
  LESSON_PATH,
  RECORDING,
  editorWithLesson,
} from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-editor"
import { renderAdminCourses } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/course-pages"

export const QUEUED_UPLOAD: NonNullable<Course["editorLesson"]["upload"]> = {
  createdAt: EDITED_COURSE.createdAt,
  failure: null,
  fileName: "take-2.mp4",
  id: "upload-boundaries",
  sizeBytes: 30_000_000,
  status: VIDEO_UPLOAD.STATUS.QUEUED,
  uploadedBytes: 30_000_000,
}

const LIBRARY = [
  { ...RECORDING, createdAt: EDITED_COURSE.createdAt, placeholder: false, updatedAt: EDITED_COURSE.createdAt },
  {
    ...RECORDING,
    createdAt: EDITED_COURSE.createdAt,
    id: "video-spare",
    lessonCount: 0,
    placeholder: false,
    title: "Spare take",
    updatedAt: EDITED_COURSE.createdAt,
  },
]

export const renderLessonVideo = async (lesson: Partial<Course["editorLesson"]> = {}) => {
  const page = await renderAdminCourses({ editor: editorWithLesson({ attachments: [], video: null, ...lesson }), path: LESSON_PATH })
  page.queryClient.setQueryData(getVideosPageQuery({ pageSize: VIDEO.LIBRARY_PAGE_SIZE }).queryKey, {
    rows: LIBRARY,
    total: LIBRARY.length,
  })

  return page
}

export const recording = (name = "take.mp4"): File => new File(["take"], name, { type: "video/mp4" })

export const videoFileInput = () => present(document.querySelector<HTMLInputElement>("input[type=file]"))
