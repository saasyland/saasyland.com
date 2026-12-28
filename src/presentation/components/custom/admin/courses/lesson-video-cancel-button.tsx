import type { JSX } from "react"

import { X } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { useEditorLesson } from "~/src/hooks/courses/use-editor-lesson"
import { useVideoUpload } from "~/src/hooks/courses/use-video-upload"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { attemptAsync } from "~/src/lib/errors/result"

import { Button } from "~/src/presentation/components/shadcn/button"

export const LessonVideoCancelButton = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const errorMessage = useErrorMessage()

  const lesson = useEditorLesson()

  const { cancel, upload } = useVideoUpload(lesson.id)

  const cancelUpload = async (): Promise<void> => {
    const cancelled = await attemptAsync(() => cancel(upload ? upload.uploadId : lesson.upload?.id))

    if (cancelled.ok) {
      toast.success(t("cancelled"))

      return
    }

    toast.error(errorMessage(cancelled.error))
  }

  return (
    <Button
      onPress={() => {
        void cancelUpload()
      }}
      size="sm"
      variant="ghost"
    >
      <X aria-hidden className="size-4" />
      {t("cancel")}
    </Button>
  )
}
