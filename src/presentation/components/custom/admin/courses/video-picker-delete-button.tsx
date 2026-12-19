import type { JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { deleteVideoMutation } from "~/src/modules/video/use-cases/delete-video"
import type { Video } from "~/src/modules/video/video.types"
import { refreshVideoLibrary } from "~/src/modules/video/video.utils"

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

export const VideoPickerDeleteButton = ({ video }: { readonly video: Video["libraryVideo"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.video.picker")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const remove = useMutation({
    ...deleteVideoMutation,
    onError: (error) => toast.error(errorMessage(error)),

    onSuccess: async () => {
      await refreshVideoLibrary(queryClient)
      toast.success(t("deleted", { title: video.title }))
    },
  })

  return (
    <AlertDialogTrigger>
      <Button
        aria-label={t("delete", { title: video.title })}
        className="size-8 text-muted-foreground hover:text-destructive"
        isPending={remove.isPending}
        size="icon"
        variant="ghost"
      >
        <Trash2 aria-hidden className="size-4" />
      </Button>
      <AlertDialog>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("deleteBody", { title: video.title })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("keep")}</AlertDialogCancel>
          <AlertDialogAction
            onPress={() => {
              remove.mutate({ videoId: video.id })
            }}
            variant="destructive"
          >
            {t("confirmDelete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialog>
    </AlertDialogTrigger>
  )
}
