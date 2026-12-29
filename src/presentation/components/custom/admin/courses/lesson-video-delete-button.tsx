import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { removeLessonVideoMutation } from "~/src/modules/lesson/use-cases/remove-lesson-video"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.ADMIN.COURSES.LESSON)

interface LessonVideoDeleteButtonProps {
  readonly video: NonNullable<Course["editorLesson"]["video"]>
}

export const LessonVideoDeleteButton = ({ video }: LessonVideoDeleteButtonProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { lessonId } = route.useParams()

  const others = video.lessonCount - 1
  const isShared = others > 0
  const action = isShared ? t("detach") : t("remove")

  const remove = useMutation(
    courseEditorMutation({
      ...removeLessonVideoMutation,

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      onSuccess: ({ deleted }) => {
        toast.success(deleted ? t("removed") : t("detached"))
      },

      queryClient,
    }),
  )

  return (
    <AlertDialogTrigger>
      <Button className="hover:text-destructive" isPending={remove.isPending} size="sm" variant="ghost">
        <Trash2 aria-hidden className="size-4" />
        {action}
      </Button>
      <ConfirmDialog
        cancel={t("keep")}
        confirm={action}
        description={isShared ? t("detachBody", { count: others, title: video.title }) : t("removeBody", { title: video.title })}
        onPress={() => {
          remove.mutate({ lessonId })
        }}
        title={isShared ? t("detachTitle") : t("removeTitle")}
      />
    </AlertDialogTrigger>
  )
}
