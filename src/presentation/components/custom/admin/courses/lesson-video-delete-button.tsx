import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { removeLessonVideoMutation } from "~/src/modules/lesson/use-cases/remove-lesson-video"

import { useErrorMessage } from "~/src/hooks/use-error-message"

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

const route = getRouteApi("/admin/courses/$courseId_/lessons/$lessonId")

interface LessonVideoDeleteButtonProps {
  readonly video: NonNullable<Course["editorLesson"]["video"]>
}

export const LessonVideoDeleteButton = ({ video }: LessonVideoDeleteButtonProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { lessonId } = route.useParams()

  const others = video.lessonCount - 1
  const action = others > 0 ? "detach" : "remove"

  const remove = useMutation(
    courseEditorMutation({
      ...removeLessonVideoMutation,
      onError: (error) => toast.error(errorMessage(error)),

      onSuccess: ({ deleted }) => {
        toast.success(t(deleted ? "removed" : "detached"))
      },

      queryClient,
    }),
  )

  return (
    <AlertDialogTrigger>
      <Button className="hover:text-destructive" isPending={remove.isPending} size="sm" variant="ghost">
        <Trash2 aria-hidden className="size-4" />
        {t(action)}
      </Button>
      <AlertDialog>
        <AlertDialogHeader>
          <AlertDialogTitle>{t(`${action}Title`)}</AlertDialogTitle>
          <AlertDialogDescription>{t(`${action}Body`, { count: others, title: video.title })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("keep")}</AlertDialogCancel>
          <AlertDialogAction
            onPress={() => {
              remove.mutate({ lessonId })
            }}
            variant="destructive"
          >
            {t(action)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialog>
    </AlertDialogTrigger>
  )
}
