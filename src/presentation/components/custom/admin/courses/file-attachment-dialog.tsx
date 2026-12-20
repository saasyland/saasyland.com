import { type JSX, useState } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { Upload } from "lucide-react"
import { FileTrigger } from "react-aria-components"
import { useFormatter, useTranslations } from "use-intl/react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import {
  LESSON_ATTACHMENT_EXTENSIONS,
  LESSON_ATTACHMENT_FILE_TYPES,
  LESSON_ATTACHMENT_MAX_MEGABYTES,
} from "~/src/modules/lesson-attachment/lesson-attachment.constants"

import { useFileAttachmentForm } from "~/src/hooks/use-file-attachment-form"
import { useFileSize } from "~/src/hooks/use-file-size"

import { TEXT_SEPARATOR } from "~/src/presentation/theme/typography"

import { chosenFile } from "~/src/lib/chosen-file"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

const ACCEPTED_TYPES = [
  ...LESSON_ATTACHMENT_EXTENSIONS.map((extension) => `.${extension}`),
  ...new Set(Object.values(LESSON_ATTACHMENT_FILE_TYPES)),
]

const route = getRouteApi("/admin/courses/$courseId_/lessons/$lessonId")

export const FileAttachmentDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const format = useFormatter()
  const fileSize = useFileSize()
  const [isOpen, setIsOpen] = useState(false)

  const { lessonId } = route.useParams()

  const { form, isPending, languages } = useFileAttachmentForm({
    lessonId,

    onSaved: () => {
      setIsOpen(false)
    },
  })

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button size="sm" variant="outline">
        <Upload aria-hidden className="size-4" />
        {t("uploadFile")}
      </Button>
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
            <FormLanguages languages={languages}>
              <TranslationsSheet fields={[{ id: "title", label: t("titleLabel") }]} languages={languages}>
                {({ language, text }) => <CourseTranslationField form={form} language={language} text={text} />}
              </TranslationsSheet>
            </FormLanguages>
            <form.Field key={languages.locale} name={`title.${languages.locale}`}>
              {(field) => (
                <LocalizedTextField
                  field={field}
                  id={`file-title-${languages.locale}`}
                  label={t("titleLabel")}
                  lang={languages.locale}
                  source={languages.texts.title}
                >
                  <CourseFieldError field={field} fieldId={`file-title-${languages.locale}`} />
                </LocalizedTextField>
              )}
            </form.Field>
            <form.Field name="file">
              {(field) => (
                <Field data-invalid={isFieldInvalid(field)}>
                  <FieldLabel>{t("file")}</FieldLabel>
                  <div className="flex flex-wrap items-center gap-3">
                    <FileTrigger
                      acceptedFileTypes={ACCEPTED_TYPES}
                      onSelect={(files) => {
                        field.handleChange(chosenFile(files))
                        field.handleBlur()
                      }}
                    >
                      <Button
                        aria-describedby="file-attachment-file-error"
                        aria-invalid={isFieldInvalid(field)}
                        size="sm"
                        variant="outline"
                      >
                        <Upload aria-hidden className="size-4" />
                        {t("chooseFile")}
                      </Button>
                    </FileTrigger>
                    {field.state.value && (
                      <span className="min-w-0 truncate font-mono text-spec text-muted-foreground">
                        {field.state.value.name}
                        {TEXT_SEPARATOR}
                        {fileSize(field.state.value.size)}
                      </span>
                    )}
                  </div>
                  <FieldDescription>
                    {t("fileHint", { max: LESSON_ATTACHMENT_MAX_MEGABYTES, types: format.list(LESSON_ATTACHMENT_EXTENSIONS) })}
                  </FieldDescription>
                  <CourseFieldError field={field} fieldId="file-attachment-file" />
                </Field>
              )}
            </form.Field>
          </FieldGroup>
          <DialogFooter>
            <Button isPending={isPending} type="submit">
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </DialogTrigger>
  )
}
