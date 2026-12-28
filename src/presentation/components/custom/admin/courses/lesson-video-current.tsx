import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"

import { useEditorLesson } from "~/src/hooks/courses/use-editor-lesson"
import { useVideoUpload } from "~/src/hooks/courses/use-video-upload"
import { useFileSize } from "~/src/hooks/intl/use-file-size"
import { useFormat } from "~/src/hooks/intl/use-format"

import { formatClock } from "~/src/lib/time/duration"

import { Badge } from "~/src/presentation/components/shadcn/badge"

import { LessonVideoDeleteButton } from "~/src/presentation/components/custom/admin/courses/lesson-video-delete-button"
import { LessonVideoFileButton } from "~/src/presentation/components/custom/admin/courses/lesson-video-file-button"
import { LessonVideoPreview } from "~/src/presentation/components/custom/admin/courses/lesson-video-preview"

interface LessonVideoCurrentProps {
  readonly video: NonNullable<Course["editorLesson"]["video"]>
}

export const LessonVideoCurrent = ({ video }: LessonVideoCurrentProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const format = useFormat()
  const fileSize = useFileSize()
  const lesson = useEditorLesson()

  const { upload } = useVideoUpload(lesson.id)

  return (
    <section aria-label={video.title} className="flex flex-col gap-3">
      <LessonVideoPreview video={video} />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="truncate text-sm font-medium text-foreground">{video.title}</p>
        <p className="text-spec text-muted-foreground tabular-nums">
          {t("details", {
            duration: formatClock(video.durationMs),
            height: video.height,
            size: fileSize(video.sizeBytes),
            width: video.width,
          })}
        </p>
        {video.captionLocales.length > 0 && (
          <p className="text-spec text-muted-foreground">{t("captions", { locales: format.list(video.captionLocales) })}</p>
        )}
        <Badge className="mt-1 self-start" variant="accent">
          {t("ready")}
        </Badge>
      </div>
      {!upload && !lesson.upload && (
        <div className="flex flex-wrap items-center gap-2">
          <LessonVideoFileButton>{t("replace")}</LessonVideoFileButton>
          <LessonVideoDeleteButton video={video} />
        </div>
      )}
    </section>
  )
}
