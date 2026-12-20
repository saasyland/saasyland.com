import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"
import { VIDEO_UPLOAD_STATUS } from "~/src/modules/video-upload/video-upload.constants"

import { LOCAL_UPLOAD_PHASE, useVideoUpload } from "~/src/hooks/use-video-upload"

import { Badge } from "~/src/presentation/components/shadcn/badge"

const UPLOAD_BADGES = {
  [VIDEO_UPLOAD_STATUS.ENCODING]: "neutral",
  [VIDEO_UPLOAD_STATUS.FAILED]: "destructive",
  [VIDEO_UPLOAD_STATUS.QUEUED]: "warning",
  [VIDEO_UPLOAD_STATUS.UPLOADING]: "warning",
} as const

export const CurriculumLessonVideoBadge = ({ lesson }: { readonly lesson: Course["editorLesson"] }): JSX.Element | undefined => {
  const t = useTranslations("pages.admin.courses.curriculum.video")

  const { upload } = useVideoUpload(lesson.id)

  if (lesson.format === LESSON_FORMAT.TEXT) {
    return <Badge variant="neutral">{t("text")}</Badge>
  }

  if (upload?.phase === LOCAL_UPLOAD_PHASE.UPLOADING) {
    return <Badge variant="neutral">{t("uploading", { percent: upload.uploadedBytes / upload.file.size })}</Badge>
  }

  if (upload) {
    return <Badge variant="warning">{t("status.uploading")}</Badge>
  }

  if (lesson.upload) {
    return <Badge variant={UPLOAD_BADGES[lesson.upload.status]}>{t(`status.${lesson.upload.status}`)}</Badge>
  }

  if (lesson.video) {
    return
  }

  return <Badge variant="warning">{t("none")}</Badge>
}
