import type { DropTarget } from "react-aria-components"

import { DRAG_AND_DROP } from "~/src/modules/_core/constants/drag-and-drop"
import { ORDERING } from "~/src/modules/_core/constants/ordering"
import { itemsInOrder } from "~/src/modules/_core/utils/ordering"
import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

export const curriculumRows = (chapters: readonly Course["editorChapter"][]): Course["curriculumRow"][] =>
  chapters.flatMap((chapter): Course["curriculumRow"][] => [
    { chapter, id: chapter.id, kind: COURSE.CURRICULUM_ROW.CHAPTER },
    ...chapter.lessons.map((lesson, index): Course["curriculumRow"] => ({
      id: lesson.id,
      kind: COURSE.CURRICULUM_ROW.LESSON,
      lesson,
      number: index + ORDERING.FIRST_POSITION,
    })),
  ])

const gapOf = ({ dropPosition, id, rows }: Course["curriculumDrop"] & { readonly rows: readonly Course["curriculumRow"][] }): number => {
  const index = rows.findIndex((row) => row.id === id)

  return dropPosition === DRAG_AND_DROP.POSITION.BEFORE ? index : index + 1
}

export const canDropInCurriculum = ({
  kind,
  rows,
  target,
}: {
  readonly kind: Course["curriculumRow"]["kind"]
  readonly rows: readonly Course["curriculumRow"][]
  readonly target: DropTarget
}): boolean => {
  if (target.type !== DRAG_AND_DROP.TARGET.ITEM || target.dropPosition === DRAG_AND_DROP.POSITION.ON) {
    return false
  }

  const gap = gapOf({ dropPosition: target.dropPosition, id: String(target.key), rows })
  if (kind === COURSE.CURRICULUM_ROW.LESSON) {
    return gap > 0
  }

  return gap === rows.length || rows[gap]?.kind === COURSE.CURRICULUM_ROW.CHAPTER
}

const isLessonRow = (
  row: Course["curriculumRow"],
): row is Extract<Course["curriculumRow"], { kind: typeof COURSE.CURRICULUM_ROW.LESSON }> => row.kind === COURSE.CURRICULUM_ROW.LESSON

const lessonAt = ({
  chapterId,
  index,
  lesson,
}: {
  readonly chapterId: Course["editorChapter"]["id"]
  readonly index: number
  readonly lesson: Course["editorLesson"]
}): Course["editorLesson"] => ({ ...lesson, chapterId, position: index + ORDERING.FIRST_POSITION })

const chapterAt = ({ chapter, index }: { readonly chapter: Course["editorChapter"]; readonly index: number }): Course["editorChapter"] => ({
  ...chapter,
  lessons: chapter.lessons.map((lesson, lessonIndex) => lessonAt({ chapterId: chapter.id, index: lessonIndex, lesson })),
  position: index + ORDERING.FIRST_POSITION,
})

const regroup = (rows: readonly Course["curriculumRow"][]): Course["editorChapter"][] => {
  const chapters: Course["editorChapter"][] = []
  let lessons: Course["editorLesson"][] = []

  for (const row of rows) {
    if (row.kind === COURSE.CURRICULUM_ROW.CHAPTER) {
      lessons = []
      chapters.push({ ...row.chapter, lessons })
    } else {
      lessons.push(row.lesson)
    }
  }

  return chapters.map((chapter, index) => chapterAt({ chapter, index }))
}

const blockOf = ({
  id,
  rows,
}: {
  readonly id: Course["curriculumRow"]["id"]
  readonly rows: readonly Course["curriculumRow"][]
}): Course["curriculumRow"][] => rows.filter((row) => row.id === id || (isLessonRow(row) && row.lesson.chapterId === id))

export const moveInCurriculum = ({
  chapters,
  drop,
  moved,
}: Course["curriculumMove"] & { readonly chapters: readonly Course["editorChapter"][] }) => {
  const rows = curriculumRows(chapters)
  const block = blockOf({ id: moved, rows })
  const moving = new Set(block)
  const gap = gapOf({ ...drop, rows })
  const before = rows.slice(0, gap).filter((row) => !moving.has(row))
  const after = rows.slice(gap).filter((row) => !moving.has(row))

  return regroup([...before, ...block, ...after])
}

export const curriculumOrder = (chapters: readonly Course["editorChapter"][]) =>
  chapters.map((chapter) => ({ chapterId: chapter.id, lessonIds: chapter.lessons.map((lesson) => lesson.id) }))

export const withoutDeletedRows = ({
  chapters,
  lessons,
  order,
}: {
  readonly chapters: readonly Pick<Course["editorChapter"], "id">[]
  readonly lessons: readonly Pick<Course["editorLesson"], "id">[]
  readonly order: Course["reorderCurriculum"]["chapters"]
}): Course["reorderCurriculum"]["chapters"] => {
  const stored = new Set([...chapters, ...lessons].map(({ id }) => id))

  return order
    .filter(({ chapterId }) => stored.has(chapterId))
    .map(({ chapterId, lessonIds }) => ({ chapterId, lessonIds: lessonIds.filter((id) => stored.has(id)) }))
}

export const curriculumInOrder = ({
  chapters,
  order,
}: {
  readonly chapters: Course["editorChapter"][]
  readonly order: Course["reorderCurriculum"]["chapters"]
}): Course["editorChapter"][] => {
  const rows = curriculumRows(chapters)
  const lessons = chapters.flatMap((chapter) => chapter.lessons)

  const ids = withoutDeletedRows({ chapters, lessons, order })
    .flatMap(({ chapterId, lessonIds }) => [chapterId, lessonIds])
    .flat()

  if (ids.length === rows.length) {
    return regroup(itemsInOrder({ ids, items: rows }))
  }

  return chapters
}
