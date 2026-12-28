import { type JSX, useState } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { FileText, Link2, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { TEXT } from "~/src/modules/_core/constants/text"
import { localize } from "~/src/modules/_core/utils/localized-text"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { deleteLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/delete-lesson-attachment"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"
import { useFileSize } from "~/src/hooks/intl/use-file-size"

import { Dialog } from "~/src/presentation/components/shadcn/dialog"
import { DropdownMenuItem, DropdownMenuSeparator } from "~/src/presentation/components/shadcn/dropdown-menu"

import { AttachmentTitleForm } from "~/src/presentation/components/custom/admin/courses/attachment-title-form"
import { DragHandle } from "~/src/presentation/components/custom/admin/courses/drag-handle"
import { EditLinkAttachmentForm } from "~/src/presentation/components/custom/admin/courses/edit-link-attachment-form"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"
import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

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
  const Icon = attachment.kind === LESSON_ATTACHMENT.KIND.LINK ? Link2 : FileText

  const remove = useMutation(
    courseEditorMutation({
      ...deleteLessonAttachmentMutation,

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      queryClient,
    }),
  )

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
            {attachment.kind === LESSON_ATTACHMENT.KIND.LINK && attachment.url}
            {attachment.kind === LESSON_ATTACHMENT.KIND.FILE && (
              <>
                {attachment.fileName}
                {TEXT.SEPARATOR}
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
      <Dialog className="sm:max-w-lg" isOpen={dialog === ATTACHMENT_DIALOG.EDIT} onOpenChange={closeDialog}>
        {attachment.kind === LESSON_ATTACHMENT.KIND.LINK && <EditLinkAttachmentForm link={attachment} />}
        {attachment.kind === LESSON_ATTACHMENT.KIND.FILE && <AttachmentTitleForm attachment={attachment} />}
      </Dialog>
      <ConfirmDialog
        isOpen={dialog === ATTACHMENT_DIALOG.DELETE}
        onOpenChange={closeDialog}
        cancel={t("cancel")}
        confirm={t("delete")}
        description={t("deleteBody", { title })}
        onPress={() => {
          remove.mutate({ attachmentId: attachment.id })
        }}
        title={t("deleteTitle")}
      />
    </div>
  )
}
