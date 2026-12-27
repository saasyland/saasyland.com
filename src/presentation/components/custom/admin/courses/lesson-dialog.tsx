import { type JSX, use } from "react"

import { useForm, useSelector } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import type { Chapter } from "~/src/modules/chapter/chapter.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import {
  LESSON_ACCESS_LEVELS,
  LESSON_FORMAT,
  LESSON_FORMATS,
  LESSON_SAVED_TOAST_ID,
  LESSON_SLUG_FIELD,
  LESSON_STATUSES,
} from "~/src/modules/lesson/lesson.constants"
import { newLessonValues } from "~/src/modules/lesson/lesson.form"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { createLessonMutation } from "~/src/modules/lesson/use-cases/create-lesson"
import { uploadLessonVideo } from "~/src/modules/video-upload/video-upload.transfer"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"
import { useFormLocale } from "~/src/hooks/use-form-locale"
import { useSlugConflict } from "~/src/hooks/use-slug-conflict"

import { attemptAsync } from "~/src/lib/errors/result"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { LessonDialogRecording } from "~/src/presentation/components/custom/admin/courses/lesson-dialog-recording"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { OptionField } from "~/src/presentation/components/custom/admin/option-field"

export const LessonDialog = ({ chapterId }: { readonly chapterId: Chapter["select"]["id"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lesson")
  const queryClient = useQueryClient()

  const { holders } = useCourseAccessNames()

  const dialog = use(OverlayTriggerStateContext)

  const create = useMutation(courseEditorMutation({ ...createLessonMutation, queryClient }))
  const refuseTakenSlug = useSlugConflict(LESSON_SLUG_FIELD)

  const form = useForm({
    defaultValues: newLessonValues(),
    listeners: { onBlur: validateOnBlur },

    onSubmit: async ({ formApi, value: { recording, ...lesson } }) => {
      const isUploading = recording instanceof File && lesson.format === LESSON_FORMAT.VIDEO
      const message = isUploading ? t("savedUploading") : t("saved")
      const created = await attemptAsync(() => create.mutateAsync({ ...lesson, chapterId }))

      if (created.ok && isUploading) {
        void uploadLessonVideo({ file: recording, lessonId: created.value.id, queryClient })
      }

      if (created.ok) {
        toast.success(message, { id: LESSON_SAVED_TOAST_ID })
        formApi.reset()
        dialog?.close()

        return
      }

      refuseTakenSlug({ error: created.error, form: formApi })
    },

    validators: { onChange: lessonZodSchemas.newLessonForm },
  })

  const format = useSelector(form.store, (state) => state.values.format)
  const languages = useFormLocale({ form, texts: ["summary", "title"] })

  return (
    <Dialog className="sm:max-w-2xl">
      <form
        className="flex flex-col gap-4"
        method="post"
        noValidate
        onSubmit={(event) => {
          void submitForm({ event, form, revealInvalid: languages.showFirstInvalid })
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("add")}</DialogTitle>
        </DialogHeader>
        <FieldGroup>
          <CourseTextFields
            fields={[
              { id: "title", label: t("title") },
              { id: "summary", label: t("summary") },
            ]}
            form={form}
            languages={languages}
            idPrefix="lesson"
          />

          <form.Field name="slug">
            {(field) => (
              <LocalizedTextField className="font-mono" field={field} id={LESSON_SLUG_FIELD.controlId} label={t("slug")}>
                <CourseFieldError field={field} fieldId={LESSON_SLUG_FIELD.controlId} />
              </LocalizedTextField>
            )}
          </form.Field>

          <div className="grid gap-4 @lg/field-group:grid-cols-2 @3xl/field-group:grid-cols-3">
            <form.Field name="access">
              {(field) => (
                <OptionField label={t("access")} onChange={field.handleChange} options={LESSON_ACCESS_LEVELS} value={field.state.value}>
                  {(access) => t(`accessLevels.${access}`, { holders })}
                </OptionField>
              )}
            </form.Field>
            <form.Field name="status">
              {(field) => (
                <OptionField label={t("status")} onChange={field.handleChange} options={LESSON_STATUSES} value={field.state.value}>
                  {(status) => t(`statuses.${status}`)}
                </OptionField>
              )}
            </form.Field>
            <form.Field name="format">
              {(field) => (
                <OptionField label={t("format")} onChange={field.handleChange} options={LESSON_FORMATS} value={field.state.value}>
                  {(option) => t(`formats.${option}`)}
                </OptionField>
              )}
            </form.Field>
          </div>
          {format === LESSON_FORMAT.VIDEO && (
            <Field>
              <FieldLabel>{t("recording")}</FieldLabel>
              <form.Field name="recording">
                {(field) => (
                  <LessonDialogRecording
                    field={field}
                    onRemove={() => {
                      form.deleteField("recording")
                    }}
                  />
                )}
              </form.Field>
              <FieldDescription>{t("recordingHint")}</FieldDescription>
            </Field>
          )}
        </FieldGroup>
        <DialogFooter>
          <Button isPending={create.isPending} type="submit">
            {t("save")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
