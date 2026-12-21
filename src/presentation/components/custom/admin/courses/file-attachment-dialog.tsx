import { type JSX, useState } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { Upload } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { useFileAttachmentForm } from "~/src/hooks/use-file-attachment-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { FileAttachmentField } from "~/src/presentation/components/custom/admin/courses/file-attachment-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

const route = getRouteApi("/admin/courses/$courseId_/lessons/$lessonId")

export const FileAttachmentDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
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
            <form.Field name="file">{(field) => <FileAttachmentField field={field} />}</form.Field>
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
