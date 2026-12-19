import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { VIDEO_UPLOAD_FAILURE, VIDEO_UPLOAD_STATUS } from "~/src/modules/video-upload/video-upload.constants"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Progress, ProgressLabel } from "~/src/presentation/components/shadcn/progress"

import { LessonVideoCancelButton } from "~/src/presentation/components/custom/admin/courses/lesson-video-cancel-button"
import { LessonVideoFileButton } from "~/src/presentation/components/custom/admin/courses/lesson-video-file-button"
import { LessonVideoProgress } from "~/src/presentation/components/custom/admin/courses/lesson-video-progress"
import { LessonVideoRetryButton } from "~/src/presentation/components/custom/admin/courses/lesson-video-retry-button"
import { CopyButton } from "~/src/presentation/components/custom/copy-button"

const ENCODE_COMMAND = `bun run video:encode:${import.meta.env.MODE}`

interface LessonVideoStoredUploadProps {
  readonly lessonId: string
  readonly upload: NonNullable<Course["editorLesson"]["upload"]>
}

export const LessonVideoStoredUpload = ({ lessonId, upload }: LessonVideoStoredUploadProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const file = { file: upload.fileName }

  return (
    <div className="flex flex-col gap-3" data-slot="video-upload">
      {upload.status === VIDEO_UPLOAD_STATUS.UPLOADING && (
        <>
          <LessonVideoProgress label={t("uploading", file)} sizeBytes={upload.sizeBytes} uploadedBytes={upload.uploadedBytes} />
          <p className="text-spec text-pretty text-muted-foreground">{t("interrupted", file)}</p>
        </>
      )}
      {upload.status === VIDEO_UPLOAD_STATUS.QUEUED && (
        <>
          <Badge className="self-start" variant="warning">
            {t("queued")}
          </Badge>
          <p className="text-spec text-pretty text-muted-foreground">{t("queuedHint", file)}</p>
          <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/40 py-1.5 pr-1.5 pl-3">
            <code className="min-w-0 truncate font-mono text-spec text-foreground">{ENCODE_COMMAND}</code>
            <CopyButton copiedLabel={t("copied")} copyLabel={t("copy")} value={ENCODE_COMMAND} />
          </div>
        </>
      )}
      {upload.status === VIDEO_UPLOAD_STATUS.ENCODING && (
        <Progress isIndeterminate>
          <ProgressLabel className="min-w-0 truncate">{t("encoding", file)}</ProgressLabel>
        </Progress>
      )}
      {upload.status === VIDEO_UPLOAD_STATUS.ENCODING && <p className="text-spec text-pretty text-muted-foreground">{t("encodingHint")}</p>}
      {upload.status === VIDEO_UPLOAD_STATUS.FAILED && (
        <>
          <Badge className="self-start" variant="destructive">
            {t("failed")}
          </Badge>
          <p className="text-spec text-pretty text-destructive" role="alert">
            {t(`failures.${upload.failure ?? VIDEO_UPLOAD_FAILURE.ENCODING}`, file)}
          </p>
        </>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {upload.status === VIDEO_UPLOAD_STATUS.UPLOADING && (
          <LessonVideoFileButton lessonId={lessonId}>{t("resume")}</LessonVideoFileButton>
        )}
        {upload.status === VIDEO_UPLOAD_STATUS.FAILED && <LessonVideoRetryButton uploadId={upload.id} />}
        {upload.status === VIDEO_UPLOAD_STATUS.FAILED && (
          <LessonVideoFileButton lessonId={lessonId}>{t("uploadAnother")}</LessonVideoFileButton>
        )}
        <LessonVideoCancelButton lessonId={lessonId} uploadId={upload.id} />
      </div>
    </div>
  )
}
