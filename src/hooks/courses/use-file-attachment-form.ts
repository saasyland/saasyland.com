import { use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE } from "~/src/modules/course/course.constants"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { uploadFormData } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { uploadLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/upload-lesson-attachment"

import { useFormLanguages } from "~/src/hooks/forms/use-form-languages"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.ADMIN.COURSES.LESSON)

export const useFileAttachmentForm = () => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const { lessonId } = route.useParams()

  const upload = useMutation({
    ...uploadLessonAttachmentMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: () => queryClient.invalidateQueries({ queryKey: COURSE.QUERY_KEYS.ALL }),
  })

  const defaultValues: LessonAttachment["fileForm"] = { title: {} }

  const form = useForm({
    defaultValues,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      const { file, title } = lessonAttachmentZodSchemas.fileForm.parse(value)
      upload.mutate(uploadFormData({ file: file.file, lessonId, title }), {
        onSuccess: () => {
          toast.success(t("saved"))
          formApi.reset()
          dialog?.close()
        },
      })
    },

    validators: { onChange: lessonAttachmentZodSchemas.fileForm },
  })

  const languages = useFormLanguages({ form, texts: ["title"] })

  return { form, isPending: upload.isPending, languages }
}
