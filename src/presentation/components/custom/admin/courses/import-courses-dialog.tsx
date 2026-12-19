import { type JSX, useState } from "react"

import { FileUp, Upload } from "lucide-react"
import { FileTrigger } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { COURSE_DOCUMENT_MEDIA_TYPE } from "~/src/modules/course/course.constants"

import { useCourseImport } from "~/src/hooks/use-course-import"

import { chosenFile } from "~/src/lib/chosen-file"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Checkbox } from "~/src/presentation/components/shadcn/checkbox"
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/src/presentation/components/shadcn/dialog"
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { ImportCoursesPlan } from "~/src/presentation/components/custom/admin/courses/import-courses-plan"
import { ImportCoursesProblems } from "~/src/presentation/components/custom/admin/courses/import-courses-problems"

const ACCEPTED_TYPES = [".json", COURSE_DOCUMENT_MEDIA_TYPE]

export const ImportCoursesDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.transfer")
  const [isOpen, setIsOpen] = useState(false)

  const { check, form, importDocument, isImporting } = useCourseImport({
    onImported: () => {
      setIsOpen(false)
    },
  })

  const changes = check.data && "changes" in check.data ? check.data.changes : 0

  const onOpenChange = (open: boolean): void => {
    setIsOpen(open)
    check.reset()
    form.reset()
  }

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={onOpenChange}>
      <Button className="h-9 gap-2" size="sm" variant="outline">
        <FileUp aria-hidden className="size-4" />
        {t("import")}
      </Button>
      <Dialog className="sm:max-w-xl">
        <form
          className="flex flex-col gap-4"
          method="post"
          noValidate
          onSubmit={(event) => {
            void submitForm({ event, form })
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("dialog.title")}</DialogTitle>
            <DialogDescription>{t("dialog.description")}</DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t("dialog.files")}</p>
          <FieldGroup>
            <form.Field name="document">
              {(field) => {
                const readDocument = async (file: File): Promise<void> => {
                  check.reset()
                  form.setFieldValue("file", file)
                  field.handleChange(await file.text())
                  field.handleBlur()
                }

                return (
                  <Field data-invalid={isFieldInvalid(field)}>
                    <FieldLabel>{t("dialog.file")}</FieldLabel>
                    <div className="flex flex-wrap items-center gap-3">
                      <FileTrigger
                        acceptedFileTypes={ACCEPTED_TYPES}
                        onSelect={(files) => {
                          const file = chosenFile(files)
                          if (file) {
                            void readDocument(file)
                          }
                        }}
                      >
                        <Button
                          aria-describedby="import-courses-document-error"
                          aria-invalid={isFieldInvalid(field)}
                          size="sm"
                          variant="outline"
                        >
                          <Upload aria-hidden className="size-4" />
                          {t("dialog.chooseFile")}
                        </Button>
                      </FileTrigger>
                      <form.Subscribe selector={(state) => state.values.file}>
                        {(file) => file && <span className="min-w-0 truncate font-mono text-spec text-muted-foreground">{file.name}</span>}
                      </form.Subscribe>
                    </div>
                    <FieldDescription>{t("dialog.fileHint")}</FieldDescription>
                    <CourseFieldError field={field} fieldId="import-courses-document" />
                  </Field>
                )
              }}
            </form.Field>
            <form.Field name="removeMissing">
              {(field) => (
                <Field orientation="horizontal">
                  <Checkbox
                    aria-describedby="import-remove-missing-hint"
                    aria-labelledby="import-remove-missing-label"
                    isSelected={field.state.value}
                    onChange={(isSelected) => {
                      check.reset()
                      field.handleChange(isSelected)
                    }}
                  />
                  <FieldContent>
                    <FieldTitle id="import-remove-missing-label">{t("dialog.removeMissing")}</FieldTitle>
                    <FieldDescription id="import-remove-missing-hint">{t("dialog.removeMissingHint")}</FieldDescription>
                  </FieldContent>
                </Field>
              )}
            </form.Field>
          </FieldGroup>
          {check.data && "problems" in check.data && <ImportCoursesProblems result={check.data} />}
          {check.data && "tallies" in check.data && <ImportCoursesPlan plan={check.data} />}
          <DialogFooter>
            <Button isPending={check.isPending} type="submit" variant="outline">
              {t("dialog.check")}
            </Button>
            <Button isDisabled={changes === 0} isPending={isImporting} onPress={importDocument}>
              {t("dialog.confirm")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </DialogTrigger>
  )
}
