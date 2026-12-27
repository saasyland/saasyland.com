import { use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { uploadFormData } from "~/src/modules/lesson-attachment/lesson-attachment.files"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { uploadLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/upload-lesson-attachment"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFormLocale } from "~/src/hooks/use-form-locale"

const route = getRouteApi("/admin/courses/$courseId_/lessons/$lessonId")

export const useFileAttachmentForm = () => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const { lessonId } = route.useParams()

  const onSuccess = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
    toast.success(t("saved"))
    dialog?.close()
  }

  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }

  const upload = useMutation({ ...uploadLessonAttachmentMutation, onError, onSuccess })

  const defaultValues: LessonAttachment["fileForm"] = { title: {} }

  const form = useForm({
    defaultValues,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      const parsed = lessonAttachmentZodSchemas.fileForm.parse(value)
      upload.mutate(uploadFormData({ file: parsed.file.file, lessonId, title: parsed.title }), {
        onSuccess: () => {
          formApi.reset()
        },
      })
    },

    validators: { onChange: lessonAttachmentZodSchemas.fileForm },
  })

  const languages = useFormLocale({ form, texts: ["title"] })

  return { form, isPending: upload.isPending, languages }
}
