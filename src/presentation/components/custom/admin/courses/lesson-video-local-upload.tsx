import type { JSX } from "react"

import { RotateCcw } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { LOCAL_UPLOAD_PHASE, type LocalVideoUpload, useVideoUpload } from "~/src/hooks/use-video-upload"

import { Button } from "~/src/presentation/components/shadcn/button"

import { LessonVideoCancelButton } from "~/src/presentation/components/custom/admin/courses/lesson-video-cancel-button"
import { LessonVideoProgress } from "~/src/presentation/components/custom/admin/courses/lesson-video-progress"

interface LessonVideoLocalUploadProps {
  readonly lessonId: string
  readonly upload: LocalVideoUpload
}

export const LessonVideoLocalUpload = ({ lessonId, upload }: LessonVideoLocalUploadProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const errorMessage = useErrorMessage()

  const { start } = useVideoUpload(lessonId)

  return (
    <div className="flex flex-col gap-3" data-slot="video-upload">
      <LessonVideoProgress
        label={t("uploading", { file: upload.file.name })}
        sizeBytes={upload.file.size}
        uploadedBytes={upload.uploadedBytes}
      />
      {upload.phase === LOCAL_UPLOAD_PHASE.UPLOADING && <p className="text-spec text-pretty text-muted-foreground">{t("keepOpen")}</p>}
      {upload.phase === LOCAL_UPLOAD_PHASE.FAILED && (
        <p className="text-spec text-pretty text-destructive" role="alert">
          {t("stopped", { reason: errorMessage(upload.error) })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {upload.phase === LOCAL_UPLOAD_PHASE.FAILED && (
          <Button
            onPress={() => {
              void start(upload.file)
            }}
            size="sm"
            variant="outline"
          >
            <RotateCcw aria-hidden className="size-4" />
            {t("resumeUpload")}
          </Button>
        )}
        <LessonVideoCancelButton lessonId={lessonId} uploadId={upload.uploadId} />
      </div>
    </div>
  )
}
