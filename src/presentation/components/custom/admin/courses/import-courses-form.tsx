import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { COURSE_IMPORT } from "~/src/modules/course/course.constants"

import { useCourseImport } from "~/src/hooks/use-course-import"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Checkbox } from "~/src/presentation/components/shadcn/checkbox"
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { Field, FieldContent, FieldDescription, FieldGroup, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { ImportCoursesDocumentField } from "~/src/presentation/components/custom/admin/courses/import-courses-document-field"
import { ImportCoursesPlan } from "~/src/presentation/components/custom/admin/courses/import-courses-plan"
import { ImportCoursesProblems } from "~/src/presentation/components/custom/admin/courses/import-courses-problems"

export const ImportCoursesForm = ({ onImported }: { readonly onImported: () => void }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.transfer.dialog")

  const { check, form, importDocument, isImporting } = useCourseImport({ onImported })
  const changes = check.data?.outcome === COURSE_IMPORT.VALID ? check.data.changes : 0

  return (
    <form
      className="flex flex-col gap-4"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>
      <p className="text-sm text-muted-foreground">{t("files")}</p>
      <FieldGroup>
        <form.Field name="document">
          {(field) => (
            <ImportCoursesDocumentField
              field={field}
              form={form}
              onRead={() => {
                check.reset()
              }}
            />
          )}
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
                <FieldTitle id="import-remove-missing-label">{t("removeMissing")}</FieldTitle>
                <FieldDescription id="import-remove-missing-hint">{t("removeMissingHint")}</FieldDescription>
              </FieldContent>
            </Field>
          )}
        </form.Field>
      </FieldGroup>
      {check.data?.outcome === COURSE_IMPORT.INVALID && <ImportCoursesProblems result={check.data} />}
      {check.data?.outcome === COURSE_IMPORT.VALID && <ImportCoursesPlan plan={check.data} />}
      <DialogFooter>
        <Button isPending={check.isPending} type="submit" variant="outline">
          {t("check")}
        </Button>
        <Button isDisabled={changes === 0} isPending={isImporting} onPress={importDocument}>
          {t("confirm")}
        </Button>
      </DialogFooter>
    </form>
  )
}
