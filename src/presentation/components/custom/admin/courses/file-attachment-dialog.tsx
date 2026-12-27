import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { useFileAttachmentForm } from "~/src/hooks/use-file-attachment-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { FileAttachmentField } from "~/src/presentation/components/custom/admin/courses/file-attachment-field"

export const FileAttachmentDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")

  const { form, isPending, languages } = useFileAttachmentForm()

  return (
    <Dialog className="sm:max-w-lg">
      <form
        className="flex flex-col gap-4"
        method="post"
        noValidate
        onSubmit={(event) => {
          void submitForm({ event, form, revealInvalid: languages.showFirstInvalid })
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("uploadFile")}</DialogTitle>
        </DialogHeader>
        <FieldGroup>
          <CourseTextFields fields={[{ id: "title", label: t("titleLabel") }]} form={form} languages={languages} idPrefix="file" />
          <form.Field name="file">{(field) => <FileAttachmentField field={field} />}</form.Field>
        </FieldGroup>
        <DialogFooter>
          <Button isPending={isPending} type="submit">
            {t("save")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
