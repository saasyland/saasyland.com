import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import type { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"

import { useUpdateAttachment } from "~/src/hooks/courses/use-update-attachment"
import { useFormLanguages } from "~/src/hooks/forms/use-form-languages"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

interface EditLinkAttachmentFormProps {
  readonly link: Extract<Course["editorAttachment"], { kind: typeof LESSON_ATTACHMENT.KIND.LINK }>
}

export const EditLinkAttachmentForm = ({ link }: EditLinkAttachmentFormProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const update = useUpdateAttachment()

  const form = useForm({
    defaultValues: { title: link.title, url: link.url },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      update.mutate({ ...value, attachmentId: link.id })
    },

    validators: { onChange: lessonAttachmentZodSchemas.linkForm },
  })

  const languages = useFormLanguages({ form, texts: ["title"] })

  return (
    <DialogForm
      confirm={t("save")}
      form={form}
      isPending={update.isPending}
      revealInvalid={languages.showFirstInvalid}
      title={t("editLink")}
    >
      <CourseTextFields fields={[{ id: COURSE.TEXT.TITLE, label: t("titleLabel") }]} form={form} languages={languages} idPrefix="link" />
      <form.Field name="url">
        {(field) => (
          <LocalizedTextField className="font-mono" field={field} id="link-url" label={t("url")}>
            <CourseFieldError field={field} fieldId="link-url" />
          </LocalizedTextField>
        )}
      </form.Field>
    </DialogForm>
  )
}
