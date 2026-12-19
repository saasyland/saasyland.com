import { type JSX, useState } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { FileText, Link2, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { LESSON_ATTACHMENT_KIND } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { deleteLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/delete-lesson-attachment"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFileSize } from "~/src/hooks/use-file-size"

import { TEXT_SEPARATOR } from "~/src/presentation/theme/typography"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/src/presentation/components/shadcn/alert-dialog"
import { DropdownMenuItem, DropdownMenuSeparator } from "~/src/presentation/components/shadcn/dropdown-menu"

import { AttachmentTitleDialog } from "~/src/presentation/components/custom/admin/courses/attachment-title-dialog"
import { DragHandle } from "~/src/presentation/components/custom/admin/courses/drag-handle"
import { LinkAttachmentDialog } from "~/src/presentation/components/custom/admin/courses/link-attachment-dialog"
import { RowMenu } from "~/src/presentation/components/custom/row-menu"

const ATTACHMENT_DIALOG = {
  DELETE: "delete",
  EDIT: "edit",
} as const

export const LessonMaterialsItem = ({ attachment }: { readonly attachment: Course["editorAttachment"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const fileSize = useFileSize()
  const [dialog, setDialog] = useState<(typeof ATTACHMENT_DIALOG)[keyof typeof ATTACHMENT_DIALOG]>()
  const title = localize({ locale: getCurrentLocale(), text: attachment.title })
  const Icon = attachment.kind === LESSON_ATTACHMENT_KIND.LINK ? Link2 : FileText

  const remove = useMutation({
    ...deleteLessonAttachmentMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: () => queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL }),
  })

  const closeDialog = (): void => {
    setDialog(undefined)
  }

  return (
    <div className="grid grid-cols-[2rem_1rem_minmax(0,1fr)_2rem] items-center gap-x-2 py-2">
      <DragHandle />
      <Icon aria-hidden className="size-4 text-muted-foreground" />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{title}</p>
        <p className="mt-0.5 flex min-w-0 text-spec text-muted-foreground">
          <span className="truncate font-mono">
            {attachment.kind === LESSON_ATTACHMENT_KIND.LINK && attachment.url}
            {attachment.kind === LESSON_ATTACHMENT_KIND.FILE && (
              <>
                {attachment.fileName}
                {TEXT_SEPARATOR}
                {fileSize(attachment.sizeBytes)}
              </>
            )}
          </span>
        </p>
      </div>
      <RowMenu label={t("menu", { title })}>
        <DropdownMenuItem
          onAction={() => {
            setDialog(ATTACHMENT_DIALOG.EDIT)
          }}
          textValue={t("edit")}
        >
          <Pencil aria-hidden />
          {t("edit")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onAction={() => {
            setDialog(ATTACHMENT_DIALOG.DELETE)
          }}
          variant="destructive"
          textValue={t("delete")}
        >
          <Trash2 aria-hidden />
          {t("delete")}
        </DropdownMenuItem>
      </RowMenu>
      {attachment.kind === LESSON_ATTACHMENT_KIND.LINK && (
        <LinkAttachmentDialog isOpen={dialog === ATTACHMENT_DIALOG.EDIT} link={attachment} onOpenChange={closeDialog} />
      )}
      {attachment.kind === LESSON_ATTACHMENT_KIND.FILE && (
        <AttachmentTitleDialog attachment={attachment} isOpen={dialog === ATTACHMENT_DIALOG.EDIT} onOpenChange={closeDialog} />
      )}
      <AlertDialog isOpen={dialog === ATTACHMENT_DIALOG.DELETE} onOpenChange={closeDialog}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("deleteBody", { title })}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction
            onPress={() => {
              remove.mutate({ attachmentId: attachment.id })
            }}
            variant="destructive"
          >
            {t("delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialog>
    </div>
  )
}
