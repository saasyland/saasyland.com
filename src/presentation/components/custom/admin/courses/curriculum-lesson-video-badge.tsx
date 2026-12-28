import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"

import { useVideoUpload } from "~/src/hooks/courses/use-video-upload"

import { Badge } from "~/src/presentation/components/shadcn/badge"

const UPLOAD_BADGES = {
  [VIDEO_UPLOAD.STATUS.ENCODING]: "neutral",
  [VIDEO_UPLOAD.STATUS.FAILED]: "destructive",
  [VIDEO_UPLOAD.STATUS.QUEUED]: "warning",
  [VIDEO_UPLOAD.STATUS.UPLOADING]: "warning",
} as const

export const CurriculumLessonVideoBadge = ({ lesson }: { readonly lesson: Course["editorLesson"] }): JSX.Element | undefined => {
  const t = useTranslations("pages.admin.courses.curriculum.video")

  const { upload } = useVideoUpload(lesson.id)

  if (lesson.format === LESSON.FORMAT.TEXT) {
    return <Badge variant="neutral">{t("text")}</Badge>
  }

  if (upload?.phase === VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.UPLOADING) {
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
