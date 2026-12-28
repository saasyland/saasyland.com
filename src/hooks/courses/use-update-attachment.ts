import { use } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { updateLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/update-lesson-attachment"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

export const useUpdateAttachment = () => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  return useMutation(
    courseEditorMutation({
      ...updateLessonAttachmentMutation,

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      onSuccess: () => {
        toast.success(t("saved"))
        dialog?.close()
      },

      queryClient,
    }),
  )
}
