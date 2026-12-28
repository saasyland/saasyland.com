import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { RotateCcw } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { retryVideoUploadMutation } from "~/src/modules/video-upload/use-cases/retry-video-upload"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"

export const LessonVideoRetryButton = ({ uploadId }: { readonly uploadId: VideoUpload["select"]["id"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const retry = useMutation(
    courseEditorMutation({
      ...retryVideoUploadMutation,

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      queryClient,
    }),
  )

  return (
    <Button
      isPending={retry.isPending}
      onPress={() => {
        retry.mutate({ uploadId })
      }}
      size="sm"
      variant="outline"
    >
      <RotateCcw aria-hidden className="size-4" />
      {t("retry")}
    </Button>
  )
}
