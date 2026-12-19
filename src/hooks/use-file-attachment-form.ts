import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"
import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { uploadFormData } from "~/src/modules/lesson-attachment/lesson-attachment.files"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { uploadLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/upload-lesson-attachment"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFormLocale } from "~/src/hooks/use-form-locale"

const uploadSchema = lessonAttachmentZodSchemas.uploadLessonAttachment.out.pick({ file: true, title: true })

interface FileAttachmentValues {
  readonly file: File | undefined
  readonly title: LocalizedText
}

const NEW_FILE: FileAttachmentValues = { file: undefined, title: { [I18N.DEFAULT_LOCALE]: "" } }

export const useFileAttachmentForm = ({ lessonId, onSaved }: { readonly lessonId: string; readonly onSaved: () => void }) => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const onSuccess = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
    toast.success(t("saved"))
    onSaved()
  }
  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }
  const upload = useMutation({ ...uploadLessonAttachmentMutation, onError, onSuccess })

  const form = useForm({
    defaultValues: NEW_FILE,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      const parsed = uploadSchema.parse(value)
      upload.mutate(uploadFormData({ file: parsed.file.file, lessonId, title: parsed.title }))
    },

    validators: { onChange: uploadSchema },
  })

  const languages = useFormLocale({ form, localized: ({ title }) => ({ texts: { title } }) })

  return { form, isPending: upload.isPending, languages }
}
