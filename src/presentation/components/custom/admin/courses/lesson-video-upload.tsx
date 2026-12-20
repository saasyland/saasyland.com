import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useEditorLesson } from "~/src/hooks/use-editor-lesson"
import type { VideoUpload } from "~/src/hooks/use-video-upload"

import { LessonVideoLocalUpload } from "~/src/presentation/components/custom/admin/courses/lesson-video-local-upload"
import { LessonVideoStoredUpload } from "~/src/presentation/components/custom/admin/courses/lesson-video-stored-upload"
import { VideoDropZone } from "~/src/presentation/components/custom/admin/courses/video-drop-zone"

export const LessonVideoUpload = ({ start, upload }: Pick<VideoUpload, "start" | "upload">): JSX.Element | undefined => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const lesson = useEditorLesson()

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
