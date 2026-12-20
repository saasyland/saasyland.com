import type { JSX } from "react"

import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query"
import { DropIndicator, GridList, GridListItem, useDragAndDrop } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { FIRST_POSITION } from "~/src/modules/_core/constants/ordering"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { placeItems } from "~/src/modules/_core/utils/ordering"
import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { DROP_POSITION } from "~/src/modules/course/course.curriculum"
import type { Course } from "~/src/modules/course/course.types"
import { LESSON_ATTACHMENT_MUTATION_KEYS } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { moveLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/move-lesson-attachment"

import { useEditorLesson } from "~/src/hooks/use-editor-lesson"
import { useErrorMessage } from "~/src/hooks/use-error-message"

import { cn } from "~/src/lib/cn"

import { LessonMaterialsItem } from "~/src/presentation/components/custom/admin/courses/lesson-materials-item"

export const LessonMaterialsList = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const lesson = useEditorLesson()
  const moves = useMutationState({
    filters: { mutationKey: LESSON_ATTACHMENT_MUTATION_KEYS.MOVE, status: "pending" },
    select: (mutation) => lessonAttachmentZodSchemas.moveLessonAttachment.parse(mutation.state.variables),
  })
  const attachments = placeItems({
    items: lesson.attachments,
    places: moves.map(({ attachmentId, position }) => ({ id: attachmentId, position })),
  })

  const save = useMutation({
    ...moveLessonAttachmentMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSettled: () => queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL }),
    scope: { id: lesson.id },
  })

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
      for (const attachment of moved) {
        save.mutate({ attachmentId: attachment.id, position: rows.indexOf(attachment) + FIRST_POSITION })
      }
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
