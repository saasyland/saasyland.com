import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useEditorLesson } from "~/src/hooks/courses/use-editor-lesson"
import { useVideoUpload } from "~/src/hooks/courses/use-video-upload"

import { LessonVideoLocalUpload } from "~/src/presentation/components/custom/admin/courses/lesson-video-local-upload"
import { LessonVideoStoredUpload } from "~/src/presentation/components/custom/admin/courses/lesson-video-stored-upload"
import { VideoDropZone } from "~/src/presentation/components/custom/admin/courses/video-drop-zone"

export const LessonVideoUpload = (): JSX.Element | undefined => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const lesson = useEditorLesson()

  const { start, upload } = useVideoUpload(lesson.id)

  if (upload) {
    return <LessonVideoLocalUpload upload={upload} />
  }

  if (lesson.upload) {
    return <LessonVideoStoredUpload upload={lesson.upload} />
  }

  if (lesson.video) {
    return
  }

  return (
    <VideoDropZone
      label={t("drop.label")}
      onFile={(file) => {
        void start(file)
      }}
    />
  )
}
