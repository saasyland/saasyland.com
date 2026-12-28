import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { chapterZodSchemas } from "~/src/modules/chapter/chapter.zod"
import { updateChapterMutation } from "~/src/modules/chapter/use-cases/update-chapter"
import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"

import { useFormLanguages } from "~/src/hooks/forms/use-form-languages"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

export const EditChapterForm = ({ chapter }: { readonly chapter: Course["editorChapter"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.chapter")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const update = useMutation(
    courseEditorMutation({
      ...updateChapterMutation,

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

  const form = useForm({
    defaultValues: { summary: chapter.summary, title: chapter.title },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      update.mutate({ ...value, chapterId: chapter.id })
    },

    validators: { onChange: chapterZodSchemas.chapterForm },
  })

  const languages = useFormLanguages({ form, texts: ["summary", "title"] })

  return (
    <DialogForm confirm={t("save")} form={form} isPending={update.isPending} revealInvalid={languages.showFirstInvalid} title={t("edit")}>
      <CourseTextFields
        fields={[
          { id: COURSE.TEXT.TITLE, label: t("title") },
          { id: COURSE.TEXT.SUMMARY, label: t("summary") },
        ]}
        form={form}
        languages={languages}
        idPrefix="chapter"
      />
    </DialogForm>
  )
}
