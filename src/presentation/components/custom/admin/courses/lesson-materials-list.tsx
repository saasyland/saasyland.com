import type { JSX } from "react"

import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query"
import { DropIndicator, GridList, GridListItem, useDragAndDrop } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { DROP_POSITION } from "~/src/modules/_core/constants/drag-and-drop"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { itemsInOrder } from "~/src/modules/_core/utils/ordering"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { LESSON_ATTACHMENT_MUTATION_KEYS } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { reorderLessonAttachmentsMutation } from "~/src/modules/lesson-attachment/use-cases/reorder-lesson-attachments"

import { useEditorLesson } from "~/src/hooks/use-editor-lesson"
import { useErrorMessage } from "~/src/hooks/use-error-message"

import { LessonMaterialsItem } from "~/src/presentation/components/custom/admin/courses/lesson-materials-item"

export const LessonMaterialsList = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const lesson = useEditorLesson()

  const unsaved = useMutationState({
    filters: { mutationKey: LESSON_ATTACHMENT_MUTATION_KEYS.REORDER, status: "pending" },
    select: (mutation) => lessonAttachmentZodSchemas.reorderLessonAttachments.parse(mutation.state.variables),
  }).findLast((move) => move.lessonId === lesson.id)

  const attachments = unsaved ? itemsInOrder({ ids: unsaved.attachmentIds, items: lesson.attachments }) : lesson.attachments

  const save = useMutation(
    courseEditorMutation({
      ...reorderLessonAttachmentsMutation,

      applySaved: ({ editor, saved: { attachmentIds } }) => ({
        ...editor,
        chapters: editor.chapters.map((chapter) => ({
          ...chapter,
          lessons: chapter.lessons.map((entry) => ({
            ...entry,
            attachments: itemsInOrder({ ids: attachmentIds, items: entry.attachments }),
          })),
        })),
      }),

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      queryClient,
    }),
  )

  const { dragAndDropHooks } = useDragAndDrop<Course["editorAttachment"]>({
    getItems: (keys) =>
      attachments
        .filter((attachment) => keys.has(attachment.id))
        .map((attachment) => ({ [CONTENT_TYPE.PLAIN_TEXT]: localize({ locale: getCurrentLocale(), text: attachment.title }) })),

    onReorder: ({ keys, target }) => {
      const moved = attachments.filter((attachment) => keys.has(attachment.id))
      const rest = attachments.filter((attachment) => !keys.has(attachment.id))
      const index = rest.findIndex((attachment) => attachment.id === target.key) + (target.dropPosition === DROP_POSITION.AFTER ? 1 : 0)
      const rows = [...rest.slice(0, index), ...moved, ...rest.slice(index)]

      save.mutate({ attachmentIds: rows.map(({ id }) => id), lessonId: lesson.id })
    },

    renderDropIndicator: (target) => (
      <DropIndicator className={({ isDropTarget }) => cn("h-0.5 rounded-full", { "bg-ring": isDropTarget })} target={target} />
    ),
  })

  return (
    <GridList aria-label={t("title")} disallowTypeAhead dragAndDropHooks={dragAndDropHooks} items={attachments}>
      {(attachment) => (
        <GridListItem
          className="border-b border-border outline-none last:border-b-0 data-allows-dragging:cursor-grab data-dragging:opacity-50 data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
          id={attachment.id}
          textValue={localize({ locale: getCurrentLocale(), text: attachment.title })}
        >
          <LessonMaterialsItem attachment={attachment} />
        </GridListItem>
      )}
    </GridList>
  )
}
