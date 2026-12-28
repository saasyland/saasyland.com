import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { setLessonFormatMutation } from "~/src/modules/lesson/use-cases/set-lesson-format"

import { useEditorLesson } from "~/src/hooks/courses/use-editor-lesson"
import { useVideoUpload } from "~/src/hooks/courses/use-video-upload"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Switch } from "~/src/presentation/components/shadcn/switch"

export const LessonVideoFormatSwitch = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video.noVideo")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const lesson = useEditorLesson()

  const { upload } = useVideoUpload(lesson.id)

  const setFormat = useMutation(
    courseEditorMutation({
      ...setLessonFormatMutation,

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      queryClient,
    }),
  )

  const hasVideo = Boolean(lesson.video ?? lesson.upload ?? upload)

  return (
    <div className="flex flex-col gap-1.5">
      <Switch
        isDisabled={hasVideo || setFormat.isPending}
        isSelected={lesson.format === LESSON.FORMAT.TEXT}
        onChange={(isSelected) => {
          setFormat.mutate({ format: isSelected ? LESSON.FORMAT.TEXT : LESSON.FORMAT.VIDEO, lessonId: lesson.id })
        }}
        size="sm"
      >
        <span className="text-sm font-medium text-foreground">{t("label")}</span>
      </Switch>
      <p className="text-spec text-pretty text-muted-foreground">{hasVideo ? t("locked") : t("description")}</p>
    </div>
  )
}
