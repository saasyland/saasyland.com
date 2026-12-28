import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { COURSE } from "~/src/modules/course/course.constants"

import { useFileAttachmentForm } from "~/src/hooks/courses/use-file-attachment-form"

import { Dialog } from "~/src/presentation/components/shadcn/dialog"

import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { FileAttachmentField } from "~/src/presentation/components/custom/admin/courses/file-attachment-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

export const FileAttachmentDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")

  const { form, isPending, languages } = useFileAttachmentForm()

  return (
    <Dialog className="sm:max-w-lg">
      <DialogForm confirm={t("save")} form={form} isPending={isPending} revealInvalid={languages.showFirstInvalid} title={t("uploadFile")}>
        <CourseTextFields fields={[{ id: COURSE.TEXT.TITLE, label: t("titleLabel") }]} form={form} languages={languages} idPrefix="file" />
        <form.Field name="file">{(field) => <FileAttachmentField field={field} />}</form.Field>
      </DialogForm>
    </Dialog>
  )
}
