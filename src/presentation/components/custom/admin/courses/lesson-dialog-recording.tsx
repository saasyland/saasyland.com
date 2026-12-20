import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { useNewLessonForm } from "~/src/hooks/use-new-lesson-form"

import { Field, FieldDescription, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { LessonDialogRecordingFile } from "~/src/presentation/components/custom/admin/courses/lesson-dialog-recording-file"

interface LessonDialogRecordingProps {
  readonly form: ReturnType<typeof useNewLessonForm>["form"]
}

export const LessonDialogRecording = ({ form }: LessonDialogRecordingProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lesson")

  return (
    <Field>
      <FieldLabel>{t("recording")}</FieldLabel>
      <form.Field name="recording">
        {(field) => (
          <LessonDialogRecordingFile
            field={field}
            onRemove={() => {
              form.deleteField("recording")
            }}
          />
        )}
      </form.Field>
      <FieldDescription>{t("recordingHint")}</FieldDescription>
    </Field>
  )
}
