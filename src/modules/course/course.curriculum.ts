import type { DropTarget } from "react-aria-components"

import { FIRST_POSITION } from "~/src/modules/_core/constants/ordering"
import { CURRICULUM_ROW, DROP_POSITION } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

type RowKind = (typeof CURRICULUM_ROW)[keyof typeof CURRICULUM_ROW]

type DropPosition = (typeof DROP_POSITION)[keyof typeof DROP_POSITION]

type Chapter = Course["editorChapter"]

type Lesson = Course["editorLesson"]

export type CurriculumRow =
  | { readonly chapter: Chapter; readonly id: string; readonly kind: typeof CURRICULUM_ROW.CHAPTER }
  | { readonly id: string; readonly kind: typeof CURRICULUM_ROW.LESSON; readonly lesson: Lesson; readonly number: number }

export interface CurriculumDrop {
  readonly dropPosition: DropPosition
  readonly id: string
}

export const curriculumRows = (chapters: readonly Chapter[]): CurriculumRow[] =>
  chapters.flatMap((chapter): CurriculumRow[] => [
    { chapter, id: chapter.id, kind: CURRICULUM_ROW.CHAPTER },
    ...chapter.lessons.map((lesson, index): CurriculumRow => ({
      id: lesson.id,
      kind: CURRICULUM_ROW.LESSON,
      lesson,
      number: index + FIRST_POSITION,
    })),
  ])

const gapOf = ({ dropPosition, id, rows }: CurriculumDrop & { readonly rows: readonly CurriculumRow[] }): number => {
  const index = rows.findIndex((row) => row.id === id)

  return dropPosition === DROP_POSITION.BEFORE ? index : index + 1
}

export const canDropInCurriculum = ({
  kind,
  rows,
  target,
}: {
  readonly kind: RowKind
  readonly rows: readonly CurriculumRow[]
  readonly target: DropTarget
}): boolean => {
  if (target.type !== "item" || target.dropPosition === DROP_POSITION.ON) {
    return false
  }

  const gap = gapOf({ dropPosition: target.dropPosition, id: String(target.key), rows })
  if (kind === CURRICULUM_ROW.LESSON) {
    return gap > 0
  }

  return gap === rows.length || rows[gap]?.kind === CURRICULUM_ROW.CHAPTER
}

type LessonRow = Extract<CurriculumRow, { kind: typeof CURRICULUM_ROW.LESSON }>

const isLessonRow = (row: CurriculumRow): row is LessonRow => row.kind === CURRICULUM_ROW.LESSON

const lessonAt = ({
  chapterId,
  index,
  lesson,
}: {
  readonly chapterId: string
  readonly index: number
  readonly lesson: Lesson
}): Lesson => ({ ...lesson, chapterId, position: index + FIRST_POSITION })

const chapterAt = ({ chapter, index }: { readonly chapter: Chapter; readonly index: number }): Chapter => ({
  ...chapter,
  lessons: chapter.lessons.map((lesson, lessonIndex) => lessonAt({ chapterId: chapter.id, index: lessonIndex, lesson })),
  position: index + FIRST_POSITION,
})

const regroup = (rows: readonly CurriculumRow[]): Chapter[] => {
  const chapters: Chapter[] = []
  let lessons: Lesson[] = []

  for (const row of rows) {
    if (row.kind === CURRICULUM_ROW.CHAPTER) {
      lessons = []
      chapters.push({ ...row.chapter, lessons })
    } else {
      lessons.push(row.lesson)
    }
  }

  return chapters.map((chapter, index) => chapterAt({ chapter, index }))
}

const blockOf = ({ id, rows }: { readonly id: string; readonly rows: readonly CurriculumRow[] }): CurriculumRow[] =>
  rows.filter((row) => row.id === id || (isLessonRow(row) && row.lesson.chapterId === id))

export const moveInCurriculum = ({
  chapters,
  drop,
  moved,
}: {
  readonly chapters: readonly Chapter[]
  readonly drop: CurriculumDrop
  readonly moved: string
}) => {
  const rows = curriculumRows(chapters)
  const block = blockOf({ id: moved, rows })
  const moving = new Set(block)
  const gap = gapOf({ ...drop, rows })
  const before = rows.slice(0, gap).filter((row) => !moving.has(row))
  const after = rows.slice(gap).filter((row) => !moving.has(row))

  return regroup([...before, ...block, ...after])
}

export const curriculumOrder = (chapters: readonly Chapter[]) =>
  chapters.map((chapter) => ({ chapterId: chapter.id, lessonIds: chapter.lessons.map((lesson) => lesson.id) }))
