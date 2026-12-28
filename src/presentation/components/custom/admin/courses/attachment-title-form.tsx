import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"

import { useUpdateAttachment } from "~/src/hooks/courses/use-update-attachment"
import { useFormLanguages } from "~/src/hooks/forms/use-form-languages"

import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

export const AttachmentTitleForm = ({ attachment }: { readonly attachment: Course["editorAttachment"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const update = useUpdateAttachment()

  const form = useForm({
    defaultValues: { title: attachment.title },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      update.mutate({ attachmentId: attachment.id, title: value.title })
    },

    validators: { onChange: lessonAttachmentZodSchemas.titleForm },
  })

  const languages = useFormLanguages({ form, texts: ["title"] })

  return (
    <DialogForm
      confirm={t("save")}
      form={form}
      isPending={update.isPending}
      revealInvalid={languages.showFirstInvalid}
      title={t("editFile")}
    >
      <CourseTextFields
        fields={[{ id: COURSE.TEXT.TITLE, label: t("titleLabel") }]}
        form={form}
        languages={languages}
        idPrefix="attachment"
      />
    </DialogForm>
  )
}
