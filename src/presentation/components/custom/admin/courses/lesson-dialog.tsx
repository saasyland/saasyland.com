import { type JSX, use } from "react"

import { useForm, useSelector } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import type { Chapter } from "~/src/modules/chapter/chapter.types"
import { COURSE } from "~/src/modules/course/course.constants"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { newLessonValues } from "~/src/modules/lesson/lesson.form"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { createLessonMutation } from "~/src/modules/lesson/use-cases/create-lesson"
import { uploadLessonVideo } from "~/src/modules/video-upload/video-upload.transfer"

import { useCourseAccessNames } from "~/src/hooks/courses/use-course-access-names"
import { useFormLanguages } from "~/src/hooks/forms/use-form-languages"
import { useSlugConflict } from "~/src/hooks/forms/use-slug-conflict"

import { attemptAsync } from "~/src/lib/errors/result"

import { Dialog } from "~/src/presentation/components/shadcn/dialog"
import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { LessonDialogRecording } from "~/src/presentation/components/custom/admin/courses/lesson-dialog-recording"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

export const LessonDialog = ({ chapterId }: { readonly chapterId: Chapter["select"]["id"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lesson")
  const queryClient = useQueryClient()

  const { holders } = useCourseAccessNames()

  const dialog = use(OverlayTriggerStateContext)

  const create = useMutation(courseEditorMutation({ ...createLessonMutation, queryClient }))
  const refuseTakenSlug = useSlugConflict(LESSON.SLUG_FIELD)

  const form = useForm({
    defaultValues: newLessonValues(),
    listeners: { onBlur: validateOnBlur },

    onSubmit: async ({ formApi, value: { recording, ...lesson } }) => {
      const isUploading = recording instanceof File && lesson.format === LESSON.FORMAT.VIDEO
      const message = isUploading ? t("savedUploading") : t("saved")
      const created = await attemptAsync(() => create.mutateAsync({ ...lesson, chapterId }))

      if (created.ok && isUploading) {
        void uploadLessonVideo({ file: recording, lessonId: created.value.id, queryClient })
      }

      if (created.ok) {
        toast.success(message, { id: LESSON.SAVED_TOAST_ID })
        formApi.reset()
        dialog?.close()

        return
      }

      refuseTakenSlug({ error: created.error, form: formApi })
    },

    validators: { onChange: lessonZodSchemas.newLessonForm },
  })

  const format = useSelector(form.store, (state) => state.values.format)
  const languages = useFormLanguages({ form, texts: ["summary", "title"] })

  return (
    <Dialog className="sm:max-w-2xl">
      <DialogForm confirm={t("save")} form={form} isPending={create.isPending} revealInvalid={languages.showFirstInvalid} title={t("add")}>
        <CourseTextFields
          fields={[
            { id: COURSE.TEXT.TITLE, label: t("title") },
            { id: COURSE.TEXT.SUMMARY, label: t("summary") },
          ]}
          form={form}
          languages={languages}
          idPrefix="lesson"
        />

        <form.Field name="slug">
          {(field) => (
            <LocalizedTextField className="font-mono" field={field} id={LESSON.SLUG_FIELD.controlId} label={t("slug")}>
              <CourseFieldError field={field} fieldId={LESSON.SLUG_FIELD.controlId} />
            </LocalizedTextField>
          )}
        </form.Field>

        <div className="grid gap-4 @lg/field-group:grid-cols-2 @3xl/field-group:grid-cols-3">
          <form.Field name="access">
            {(field) => (
              <OptionField
                field={field}
                label={t("access")}
                options={LESSON.ACCESS_LEVELS.map((id) => ({ id, label: t(`accessLevels.${id}`, { holders }) }))}
              />
            )}
          </form.Field>
          <form.Field name="status">
            {(field) => (
              <OptionField field={field} label={t("status")} options={LESSON.STATUSES.map((id) => ({ id, label: t(`statuses.${id}`) }))} />
            )}
          </form.Field>
          <form.Field name="format">
            {(field) => (
              <OptionField field={field} label={t("format")} options={LESSON.FORMATS.map((id) => ({ id, label: t(`formats.${id}`) }))} />
            )}
          </form.Field>
        </div>
        {format === LESSON.FORMAT.VIDEO && (
          <Field>
            <FieldLabel>{t("recording")}</FieldLabel>
            <form.Field name="recording">{(field) => <LessonDialogRecording field={field} />}</form.Field>
            <FieldDescription>{t("recordingHint")}</FieldDescription>
          </Field>
        )}
      </DialogForm>
    </Dialog>
  )
}
