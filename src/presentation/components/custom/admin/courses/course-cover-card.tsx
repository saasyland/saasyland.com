import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { ImageUp, Trash2 } from "lucide-react"
import { FileTrigger } from "react-aria-components"
import { useFormatter, useTranslations } from "use-intl/react"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE_COVER_MAX_MEGABYTES, COURSE_COVER_SIZE, COURSE_COVER_SOURCE_TYPES } from "~/src/modules/course/course.cover"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"

import { useCourseCoverForm } from "~/src/hooks/use-course-cover-form"
import { useFileSize } from "~/src/hooks/use-file-size"

import { TEXT_SEPARATOR } from "~/src/presentation/theme/typography"

import { chosenFile } from "~/src/lib/chosen-file"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"

const PREVIEW_SIZES = "28rem"
const SOURCE_EXTENSIONS = Object.keys(COURSE_COVER_SOURCE_TYPES)
const SOURCE_NAMES = SOURCE_EXTENSIONS.map((extension) => extension.toUpperCase())
const ACCEPTED_TYPES = [...SOURCE_EXTENSIONS.map((extension) => `.${extension}`), ...Object.values(COURSE_COVER_SOURCE_TYPES)]
const FILE_ID = "course-cover-file"

const route = getRouteApi("/admin/courses/$courseId")

export const CourseCoverCard = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.cover")
  const format = useFormatter()
  const fileSize = useFileSize()

  const { courseId } = route.useParams()

  const { course } = useSuspenseQuery(courseEditorQuery({ courseId })).data
  const hasCover = Boolean(course.cover)

  const { form, isUploading, remove } = useCourseCoverForm(courseId)

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("title")}</h2>
          </CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <CourseCover
            className="w-full rounded-md border border-border"
            course={{ cover: course.cover, icon: course.icon, title: localize({ locale: getCurrentLocale(), text: course.title }) }}
            sizes={PREVIEW_SIZES}
          />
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
                    <Button aria-describedby={`${FILE_ID}-error`} aria-invalid={isFieldInvalid(field)} size="sm" variant="outline">
                      <ImageUp aria-hidden className="size-4" />
                      {t("choose")}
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
                  {t("hint", {
                    height: String(COURSE_COVER_SIZE.height),
                    max: COURSE_COVER_MAX_MEGABYTES,
                    types: format.list(SOURCE_NAMES, { type: "disjunction" }),
                    width: String(COURSE_COVER_SIZE.width),
                  })}
                </FieldDescription>
                <CourseFieldError field={field} fieldId={FILE_ID} />
              </Field>
            )}
          </form.Field>
        </CardContent>
        <CardFooter className="flex-wrap justify-end gap-2">
          {hasCover && (
            <AlertDialogTrigger>
              <Button isPending={remove.isPending} size="sm" variant="outline">
                <Trash2 aria-hidden className="size-4" />
                {t("remove")}
              </Button>
              <AlertDialog>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("removeDialog.title")}</AlertDialogTitle>
                  <AlertDialogDescription>{t("removeDialog.description")}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("removeDialog.cancel")}</AlertDialogCancel>
                  <AlertDialogAction
                    onPress={() => {
                      remove.mutate({ courseId })
                    }}
                    variant="destructive"
                  >
                    {t("removeDialog.confirm")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialog>
            </AlertDialogTrigger>
          )}
          <Button isPending={isUploading} size="sm" type="submit">
            {t(hasCover ? "replace" : "upload")}
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}
