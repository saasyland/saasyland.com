import { v7 } from "uuid"

import { ORDERING } from "~/src/modules/_core/constants/ordering"
import { nextPosition } from "~/src/modules/_core/utils/ordering"
import type { Course } from "~/src/modules/course/course.types"
import { attachedLinks } from "~/src/modules/lesson-attachment/lesson-attachment.server"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { omit } from "~/src/lib/collections/omit"

const placeByOrder = <TItem>({
  items,
  rows,
  siblings,
}: {
  readonly items: readonly TItem[]
  readonly rows: readonly { readonly id: string }[]
  readonly siblings: readonly { readonly position: number }[]
}) => {
  const firstPosition = nextPosition(siblings) - rows.length

  return items.map((item, index) => ({ id: rows[index]?.id ?? v7(), item, position: firstPosition + index }))
}

const placeLinks = ({
  attachments,
  lessonId,
  links,
}: Pick<Course["savedLesson"], "attachments"> & Pick<Course["documentLesson"], "links"> & { readonly lessonId: Lesson["select"]["id"] }) =>
  placeByOrder({ items: links, rows: attachedLinks(attachments), siblings: attachments }).map(({ id, item, position }) => ({
    fields: item,
    id,
    lessonId,
    position,
  }))

const isIncreasing = (values: readonly number[]): boolean =>
  new Set(values).size === values.length &&
  values.toSorted((first, second) => first - second).every((value, index) => value === values[index])

const placeLessons = ({
  chapterId,
  courseId,
  entries,
  kept,
}: Pick<Lesson["select"], "chapterId" | "courseId"> & {
  readonly entries: readonly { readonly entry: Course["documentLesson"]; readonly row: Course["savedLesson"] | undefined }[]
  readonly kept: readonly Course["savedLesson"][]
}) => {
  const rows = [...entries.map(({ row }) => row), ...kept]
  const positions = rows.flatMap((row) => (row?.chapterId === chapterId ? [row.position] : []))
  const inPlace = positions.length === rows.length && isIncreasing(positions)

  return {
    lessons: entries.map(({ entry: { links, ...fields }, row }, index) => {
      const { attachments, id } = row ?? { attachments: [], id: v7() }
      const position = inPlace && row ? row.position : index + ORDERING.FIRST_POSITION

      return { courseId, fields: { ...fields, chapterId, position }, id, links: placeLinks({ attachments, lessonId: id, links }) }
    }),
    moved: inPlace ? [] : kept.map(({ id }, index) => ({ id, position: entries.length + index + ORDERING.FIRST_POSITION })),
  }
}

const placeCourse = ({
  course: { chapters, ...fields },
  removeMissing,
  row,
}: {
  readonly course: Course["documentCourse"]
  readonly removeMissing: boolean
  readonly row: Course["savedCourse"] | undefined
}) => {
  const saved = row ?? { chapters: [], id: v7(), lessons: [] }
  const lessonsBySlug = new Map(saved.lessons.map((lesson) => [lesson.slug, lesson]))

  const slugs = new Set(chapters.flatMap(({ lessons }) => lessons.map(({ slug }) => slug)))
  const kept = removeMissing ? [] : saved.lessons.filter(({ slug }) => !slugs.has(slug))
  const keptByChapter = Map.groupBy(kept, ({ chapterId }) => chapterId)

  const placedChapters = placeByOrder({ items: chapters, rows: saved.chapters, siblings: saved.chapters })

  const placedLessons = placedChapters.map(({ id, item }) =>
    placeLessons({
      chapterId: id,
      courseId: saved.id,
      entries: item.lessons.map((entry) => ({ entry, row: lessonsBySlug.get(entry.slug) })),
      kept: keptByChapter.get(id) ?? [],
    }),
  )

  return {
    chapters: placedChapters.map(({ id, item, position }) => ({
      courseId: saved.id,
      fields: omit({ keys: ["lessons"], object: item }),
      id,
      position,
    })),
    course: { fields, id: saved.id },
    lessons: placedLessons.flatMap(({ lessons }) => lessons),
    moved: placedLessons.flatMap(({ moved }) => moved),
  }
}

export const placeCourses = ({
  courses,
  removeMissing,
  rows,
}: {
  readonly courses: readonly Course["documentCourse"][]
  readonly removeMissing: boolean
  readonly rows: readonly Course["savedCourse"][]
}) => {
  const rowsBySlug = new Map(rows.map((row) => [row.slug, row]))
  const placed = courses.map((course) => placeCourse({ course, removeMissing, row: rowsBySlug.get(course.slug) }))
  const lessons = placed.flatMap((course) => course.lessons)

  return {
    chapters: placed.flatMap(({ chapters }) => chapters),
    courses: placed.map(({ course }) => course),
    lessons,
    links: lessons.flatMap(({ links }) => links),
    moved: placed.flatMap(({ moved }) => moved),
  }
}
