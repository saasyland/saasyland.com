import { type JSX, useState } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { deleteChapterMutation } from "~/src/modules/chapter/use-cases/delete-chapter"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"
import { DropdownMenuItem, DropdownMenuSeparator } from "~/src/presentation/components/shadcn/dropdown-menu"

import { CurriculumDeleteDialog } from "~/src/presentation/components/custom/admin/courses/curriculum-delete-dialog"
import { DragHandle } from "~/src/presentation/components/custom/admin/courses/drag-handle"
import { EditChapterForm } from "~/src/presentation/components/custom/admin/courses/edit-chapter-form"
import { LessonDialog } from "~/src/presentation/components/custom/admin/courses/lesson-dialog"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

const CHAPTER_DIALOG = {
  DELETE: "delete",
  EDIT: "edit",
} as const

interface CurriculumChapterProps {
  readonly chapter: Course["editorChapter"]
  readonly isFirst: boolean
}

export const CurriculumChapter = ({ chapter, isFirst }: CurriculumChapterProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.curriculum")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const [dialog, setDialog] = useState<(typeof CHAPTER_DIALOG)[keyof typeof CHAPTER_DIALOG]>()
  const title = localize({ locale: getCurrentLocale(), text: chapter.title })
  const summary = localize({ locale: getCurrentLocale(), text: chapter.summary })

  const remove = useMutation(
    courseEditorMutation({
      ...deleteChapterMutation,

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
    <div
      className={cn(
        "grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-2 gap-y-2 rounded-lg border border-border bg-muted/40 py-2.5 pr-1 pl-2",
        { "mt-4": !isFirst },
      )}
    >
      <DragHandle />
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-48 pt-1">
          <h3 className="text-sm font-semibold text-pretty text-foreground">{title}</h3>
          {Boolean(summary) && <p className="mt-0.5 text-spec text-pretty text-muted-foreground">{summary}</p>}
          {chapter.lessons.length === 0 && <p className="mt-0.5 text-spec text-pretty text-muted-foreground">{t("noLessons")}</p>}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <DialogTrigger>
            <Button aria-label={t("addLessonTo", { name: title })} className="h-8 text-muted-foreground" size="sm" variant="ghost">
              <Plus aria-hidden className="size-4" />
              <span className="max-sm:sr-only">{t("addLesson")}</span>
            </Button>
            <LessonDialog chapterId={chapter.id} />
          </DialogTrigger>
          <RowMenu label={t("menu", { name: title })}>
            <DropdownMenuItem
              onAction={() => {
                setDialog(CHAPTER_DIALOG.EDIT)
              }}
              textValue={t("edit")}
            >
              <Pencil aria-hidden />
              {t("edit")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onAction={() => {
                setDialog(CHAPTER_DIALOG.DELETE)
              }}
              variant="destructive"
              textValue={t("delete")}
            >
              <Trash2 aria-hidden />
              {t("delete")}
            </DropdownMenuItem>
          </RowMenu>
          <Dialog className="sm:max-w-lg" isOpen={dialog === CHAPTER_DIALOG.EDIT} onOpenChange={closeDialog}>
            <EditChapterForm chapter={chapter} />
          </Dialog>
          <CurriculumDeleteDialog
            description={t("deleteChapterBody", { name: title })}
            isOpen={dialog === CHAPTER_DIALOG.DELETE}
            onPress={() => {
              remove.mutate({ chapterId: chapter.id })
            }}
            onOpenChange={closeDialog}
            title={t("deleteChapterTitle")}
          />
        </div>
      </div>
    </div>
  )
}
