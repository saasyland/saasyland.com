import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { DropIndicator, GridList, GridListItem, useDragAndDrop } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { CURRICULUM_DRAG_TYPES, CURRICULUM_ROW } from "~/src/modules/course/course.constants"
import { type CurriculumRow, canDropInCurriculum, curriculumRows, moveInCurriculum } from "~/src/modules/course/course.curriculum"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"

import { useCurriculumOrder } from "~/src/hooks/use-curriculum-order"

import { CurriculumChapter } from "~/src/presentation/components/custom/admin/courses/curriculum-chapter"
import { CurriculumLesson } from "~/src/presentation/components/custom/admin/courses/curriculum-lesson"

const route = getRouteApi("/admin/courses/$courseId")

export const CurriculumList = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.curriculum")
  const locale = getCurrentLocale()

  const { courseId } = route.useParams()

  const { data } = useSuspenseQuery(courseEditorQuery({ courseId }))

  const rows = curriculumRows(data.chapters)
  const reorder = useCurriculumOrder(data)

  const rowTitle = (row: CurriculumRow): string =>
    localize({ locale, text: row.kind === CURRICULUM_ROW.CHAPTER ? row.chapter.title : row.lesson.title })

  const { dragAndDropHooks } = useDragAndDrop<CurriculumRow>({
    getDropOperation: (target, types) => {
      const isChapter = types.has(CURRICULUM_DRAG_TYPES[CURRICULUM_ROW.CHAPTER])

      return canDropInCurriculum({ kind: isChapter ? CURRICULUM_ROW.CHAPTER : CURRICULUM_ROW.LESSON, rows, target }) ? "move" : "cancel"
    },

    getItems: (keys) =>
      rows
        .filter((row) => keys.has(row.id))
        .map((row) => ({ [CURRICULUM_DRAG_TYPES[row.kind]]: row.id, [CONTENT_TYPE.PLAIN_TEXT]: rowTitle(row) })),

    onReorder: ({ keys, target }) => {
      const [moved] = keys
      reorder(
        moveInCurriculum({
          chapters: data.chapters,
          drop: { dropPosition: target.dropPosition, id: String(target.key) },
          moved: String(moved),
        }),
      )
    },

    renderDropIndicator: (target) => (
      <DropIndicator className={({ isDropTarget }) => cn("h-0.5 rounded-full", { "bg-ring": isDropTarget })} target={target} />
    ),
  })

  return (
    <GridList aria-label={t("title")} disallowTypeAhead dragAndDropHooks={dragAndDropHooks} items={rows}>
      {(row) => (
        <GridListItem
          className="outline-none data-allows-dragging:cursor-grab data-dragging:opacity-50 data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
          id={row.id}
          textValue={rowTitle(row)}
        >
          {row.kind === CURRICULUM_ROW.CHAPTER && <CurriculumChapter chapter={row.chapter} isFirst={rows.indexOf(row) === 0} />}
          {row.kind === CURRICULUM_ROW.LESSON && <CurriculumLesson lesson={row.lesson} number={row.number} />}
        </GridListItem>
      )}
    </GridList>
  )
}
