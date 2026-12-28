import type { JSX } from "react"

import { GridList, GridListItem, useDragAndDrop } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { DRAG_AND_DROP } from "~/src/modules/_core/constants/drag-and-drop"
import { HTTP } from "~/src/modules/_core/constants/http"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE } from "~/src/modules/course/course.constants"
import { canDropInCurriculum } from "~/src/modules/course/course.curriculum"
import type { Course } from "~/src/modules/course/course.types"

import { useCurriculumOrder } from "~/src/hooks/courses/use-curriculum-order"

import { CurriculumChapter } from "~/src/presentation/components/custom/admin/courses/curriculum-chapter"
import { CurriculumLesson } from "~/src/presentation/components/custom/admin/courses/curriculum-lesson"

export const CurriculumList = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.curriculum")
  const locale = getCurrentLocale()

  const { move, rows } = useCurriculumOrder()

  const rowTitle = (row: Course["curriculumRow"]): string =>
    localize({ locale, text: row.kind === COURSE.CURRICULUM_ROW.CHAPTER ? row.chapter.title : row.lesson.title })

  const { dragAndDropHooks } = useDragAndDrop<Course["curriculumRow"]>({
    getDropOperation: (target, types) => {
      const isChapter = types.has(COURSE.CURRICULUM_DRAG_TYPES[COURSE.CURRICULUM_ROW.CHAPTER])
      const kind = isChapter ? COURSE.CURRICULUM_ROW.CHAPTER : COURSE.CURRICULUM_ROW.LESSON

      return canDropInCurriculum({ kind, rows, target }) ? DRAG_AND_DROP.OPERATION.MOVE : DRAG_AND_DROP.OPERATION.CANCEL
    },

    getItems: (keys) =>
      rows
        .filter((row) => keys.has(row.id))
        .map((row) => ({ [COURSE.CURRICULUM_DRAG_TYPES[row.kind]]: row.id, [HTTP.CONTENT_TYPE.PLAIN_TEXT]: rowTitle(row) })),

    onReorder: ({ keys, target }) => {
      const [moved] = keys
      move({ drop: { dropPosition: target.dropPosition, id: String(target.key) }, moved: String(moved) })
    },
  })

  return (
    <GridList aria-label={t("title")} disallowTypeAhead dragAndDropHooks={dragAndDropHooks} items={rows}>
      {(row) => (
        <GridListItem
          className="outline-none data-allows-dragging:cursor-grab data-dragging:opacity-50 data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
          id={row.id}
          textValue={rowTitle(row)}
        >
          {row.kind === COURSE.CURRICULUM_ROW.CHAPTER && <CurriculumChapter chapter={row.chapter} isFirst={rows.indexOf(row) === 0} />}
          {row.kind === COURSE.CURRICULUM_ROW.LESSON && <CurriculumLesson lesson={row.lesson} number={row.number} />}
        </GridListItem>
      )}
    </GridList>
  )
}
