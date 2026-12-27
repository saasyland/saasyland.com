import { describe, expect, it } from "vite-plus/test"

import { DROP_POSITION } from "~/src/modules/_core/constants/drag-and-drop"
import { CURRICULUM_ROW } from "~/src/modules/course/course.constants"
import {
  canDropInCurriculum,
  curriculumInOrder,
  curriculumOrder,
  curriculumRows,
  moveInCurriculum,
} from "~/src/modules/course/course.curriculum"
import type { Course } from "~/src/modules/course/course.types"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"

const lesson = ({
  chapterId,
  id,
  position,
}: {
  readonly chapterId: string
  readonly id: string
  readonly position: number
}): Course["editorLesson"] => ({
  access: LESSON_ACCESS.PAID,
  attachments: [],
  chapterId,
  description: {},
  format: LESSON_FORMAT.VIDEO,
  id,
  keyMoments: [],
  position,
  slug: id,
  status: LESSON_STATUS.DRAFT,
  summary: { "en-US": id },
  title: { "en-US": id },
  video: null,
})

const chapter = ({
  id,
  lessonIds,
  position,
}: {
  readonly id: string
  readonly lessonIds: readonly string[]
  readonly position: number
}): Course["editorChapter"] => ({
  id,
  lessons: lessonIds.map((lessonId, index) => lesson({ chapterId: id, id: lessonId, position: index + 1 })),
  position,
  summary: {},
  title: { "en-US": id },
})

const CHAPTERS = [
  chapter({ id: "one", lessonIds: ["a", "b"], position: 1 }),
  chapter({ id: "two", lessonIds: [], position: 2 }),
  chapter({ id: "three", lessonIds: ["c"], position: 3 }),
]

const ROWS = curriculumRows(CHAPTERS)

const orderOf = (chapters: readonly Course["editorChapter"][]) =>
  chapters.map(({ id, lessons, position }) => [id, position, lessons.map((entry) => `${entry.id}:${entry.chapterId}:${entry.position}`)])

describe("curriculum rows", () => {
  it("lists every chapter followed by its lessons", () => {
    expect(ROWS.map(({ id, kind }) => `${kind}:${id}`)).toStrictEqual([
      "chapter:one",
      "lesson:a",
      "lesson:b",
      "chapter:two",
      "chapter:three",
      "lesson:c",
    ])
    expect(curriculumOrder(CHAPTERS)).toStrictEqual([
      { chapterId: "one", lessonIds: ["a", "b"] },
      { chapterId: "two", lessonIds: [] },
      { chapterId: "three", lessonIds: ["c"] },
    ])
  })

  it("numbers the lessons from one within each chapter, whatever their stored positions", () => {
    const rows = curriculumRows([
      chapter({ id: "one", lessonIds: [], position: 1 }),
      {
        ...chapter({ id: "two", lessonIds: ["d", "e"], position: 2 }),
        lessons: [lesson({ chapterId: "two", id: "d", position: 7 }), lesson({ chapterId: "two", id: "e", position: 9 })],
      },
    ])

    expect(rows.filter((row) => row.kind === CURRICULUM_ROW.LESSON).map(({ id, number }) => `${id}:${number}`)).toStrictEqual([
      "d:1",
      "e:2",
    ])
  })
})

describe("drops in the curriculum", () => {
  it.each([
    { allowed: true, key: "one", kind: CURRICULUM_ROW.LESSON, position: DROP_POSITION.AFTER },
    { allowed: true, key: "three", kind: CURRICULUM_ROW.LESSON, position: DROP_POSITION.BEFORE },
    { allowed: false, key: "one", kind: CURRICULUM_ROW.LESSON, position: DROP_POSITION.BEFORE },
    { allowed: false, key: "a", kind: CURRICULUM_ROW.LESSON, position: DROP_POSITION.ON },
    { allowed: true, key: "one", kind: CURRICULUM_ROW.CHAPTER, position: DROP_POSITION.BEFORE },
    { allowed: true, key: "b", kind: CURRICULUM_ROW.CHAPTER, position: DROP_POSITION.AFTER },
    { allowed: true, key: "c", kind: CURRICULUM_ROW.CHAPTER, position: DROP_POSITION.AFTER },
    { allowed: false, key: "a", kind: CURRICULUM_ROW.CHAPTER, position: DROP_POSITION.AFTER },
    { allowed: false, key: "three", kind: CURRICULUM_ROW.CHAPTER, position: DROP_POSITION.AFTER },
  ])("allows a $kind $position $key: $allowed", ({ allowed, key, kind, position }) => {
    expect(canDropInCurriculum({ kind, rows: ROWS, target: { dropPosition: position, key, type: "item" } })).toBe(allowed)
  })

  it("refuses a drop on the list itself", () => {
    expect(canDropInCurriculum({ kind: CURRICULUM_ROW.LESSON, rows: ROWS, target: { type: "root" } })).toBe(false)
  })
})

describe("moves in the curriculum", () => {
  it("moves a lesson within its chapter", () => {
    expect(
      orderOf(moveInCurriculum({ chapters: CHAPTERS, drop: { dropPosition: DROP_POSITION.BEFORE, id: "a" }, moved: "b" })),
    ).toStrictEqual([
      ["one", 1, ["b:one:1", "a:one:2"]],
      ["two", 2, []],
      ["three", 3, ["c:three:1"]],
    ])
  })

  it("moves a lesson into an empty chapter and to the end of the last one", () => {
    expect(
      orderOf(moveInCurriculum({ chapters: CHAPTERS, drop: { dropPosition: DROP_POSITION.AFTER, id: "two" }, moved: "a" })),
    ).toStrictEqual([
      ["one", 1, ["b:one:1"]],
      ["two", 2, ["a:two:1"]],
      ["three", 3, ["c:three:1"]],
    ])
    expect(
      orderOf(moveInCurriculum({ chapters: CHAPTERS, drop: { dropPosition: DROP_POSITION.AFTER, id: "c" }, moved: "b" })),
    ).toStrictEqual([
      ["one", 1, ["a:one:1"]],
      ["two", 2, []],
      ["three", 3, ["c:three:1", "b:three:2"]],
    ])
  })

  it("moves a chapter with its lessons", () => {
    expect(
      orderOf(moveInCurriculum({ chapters: CHAPTERS, drop: { dropPosition: DROP_POSITION.AFTER, id: "c" }, moved: "one" })),
    ).toStrictEqual([
      ["two", 1, []],
      ["three", 2, ["c:three:1"]],
      ["one", 3, ["a:one:1", "b:one:2"]],
    ])
    expect(
      orderOf(moveInCurriculum({ chapters: CHAPTERS, drop: { dropPosition: DROP_POSITION.BEFORE, id: "one" }, moved: "three" })),
    ).toStrictEqual([
      ["three", 1, ["c:three:1"]],
      ["one", 2, ["a:one:1", "b:one:2"]],
      ["two", 3, []],
    ])
  })
})

describe("the curriculum in a given order", () => {
  it("puts the chapters and their lessons where the order says and numbers them again", () => {
    const order = [
      { chapterId: "three", lessonIds: ["b", "c"] },
      { chapterId: "one", lessonIds: [] },
      { chapterId: "two", lessonIds: ["a"] },
    ]

    const chapters = curriculumInOrder({ chapters: CHAPTERS, order })

    expect(curriculumOrder(chapters)).toStrictEqual(order)
    expect(orderOf(chapters)).toStrictEqual([
      ["three", 1, ["b:three:1", "c:three:2"]],
      ["one", 2, []],
      ["two", 3, ["a:two:1"]],
    ])
  })

  it("leaves out the chapters and lessons that were deleted", () => {
    const order = [
      { chapterId: "gone", lessonIds: ["gone too"] },
      { chapterId: "three", lessonIds: ["c"] },
      { chapterId: "one", lessonIds: ["b", "gone as well", "a"] },
      { chapterId: "two", lessonIds: [] },
    ]

    expect(curriculumOrder(curriculumInOrder({ chapters: CHAPTERS, order }))).toStrictEqual([
      { chapterId: "three", lessonIds: ["c"] },
      { chapterId: "one", lessonIds: ["b", "a"] },
      { chapterId: "two", lessonIds: [] },
    ])
  })

  it.each([
    { order: [{ chapterId: "one", lessonIds: ["b"] }], what: "a lesson left out" },
    {
      order: [
        { chapterId: "gone", lessonIds: ["a"] },
        { chapterId: "one", lessonIds: ["b"] },
      ],
      what: "a lesson moved into a deleted chapter",
    },
  ])("changes nothing for an order with $what, which the server refuses", ({ order }) => {
    const rest = [
      { chapterId: "three", lessonIds: ["c"] },
      { chapterId: "two", lessonIds: [] },
    ]

    expect(curriculumInOrder({ chapters: CHAPTERS, order: [...order, ...rest] })).toBe(CHAPTERS)
  })
})
