import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { X } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useVideoUpload } from "~/src/hooks/use-video-upload"

import { Button } from "~/src/presentation/components/shadcn/button"

const route = getRouteApi("/admin/courses/$courseId_/lessons/$lessonId")

interface LessonVideoCancelButtonProps {
  readonly uploadId: string | undefined
}

export const LessonVideoCancelButton = ({ uploadId }: LessonVideoCancelButtonProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const errorMessage = useErrorMessage()

  const { lessonId } = route.useParams()

  const { cancel } = useVideoUpload(lessonId)

  const cancelUpload = async (): Promise<void> => {
    try {
      await cancel(uploadId)
    } catch (error: unknown) {
      toast.error(errorMessage(error))

      return
    }

    toast.success(t("cancelled"))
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
