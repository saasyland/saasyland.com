import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { chapter, chapterRelations, chaptersOfCourse } from "~/src/modules/chapter/chapter.schema"
import { course } from "~/src/modules/course/course.schema"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { attachmentsOfLesson, lessonAttachment, lessonAttachmentRelations } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { lessonProgressZodSchemas } from "~/src/modules/lesson-progress/lesson-progress.zod"
import { lesson, lessonRelations, lessonsOfChapter, lessonsOfCourse } from "~/src/modules/lesson/lesson.schema"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"

import { foreignKeysOf, relationsOf } from "~/src/lib/testing/lib/database-schema"

const COURSE_TABLES = {
  attachmentsOfLesson,
  chapter,
  chapterRelations,
  chaptersOfCourse,
  course,
  lesson,
  lessonAttachment,
  lessonAttachmentRelations,
  lessonRelations,
  lessonsOfChapter,
  lessonsOfCourse,
}

describe("course schemas", () => {
  it("deletes chapters, lessons, their materials and progress with their parents, and keeps a lesson whose video is deleted", () => {
    const parentColumns = ["id"]

    expect(foreignKeysOf(chapter)).toStrictEqual([{ columns: ["course_id"], onDelete: "cascade", parent: "course", parentColumns }])
    expect(foreignKeysOf(lesson)).toStrictEqual([
      { columns: ["chapter_id"], onDelete: "cascade", parent: "chapter", parentColumns },
      { columns: ["course_id"], onDelete: "cascade", parent: "course", parentColumns },
      { columns: ["video_id"], onDelete: "set null", parent: "video", parentColumns },
    ])
    expect(foreignKeysOf(lessonProgress)).toStrictEqual([
      { columns: ["lesson_id"], onDelete: "cascade", parent: "lesson", parentColumns },
      { columns: ["user_id"], onDelete: "cascade", parent: "user", parentColumns },
    ])
    expect(foreignKeysOf(lessonAttachment)).toStrictEqual([
      { columns: ["lesson_id"], onDelete: "cascade", parent: "lesson", parentColumns },
    ])
  })

  it("relates courses, chapters, lessons, their materials and videos", () => {
    expect(relationsOf({ schema: COURSE_TABLES, table: "course" })).toStrictEqual(["chapters", "lessons"])
    expect(relationsOf({ schema: COURSE_TABLES, table: "chapter" })).toStrictEqual(["course", "lessons"])
    expect(relationsOf({ schema: COURSE_TABLES, table: "lesson" })).toStrictEqual(["attachments", "chapter", "course", "video"])
    expect(relationsOf({ schema: COURSE_TABLES, table: "lessonAttachment" })).toStrictEqual(["lesson"])
  })

  it.each([
    ["the-walkthrough", true],
    ["lesson-01", true],
    ["The-Walkthrough", false],
    ["double--dash", false],
    ["-leading", false],
    ["", false],
    ["a".repeat(97), false],
  ])("accepts the slug %s: %s", (slug, valid) => {
    expect(fieldsZodSchemas.slug.safeParse(slug).success).toBe(valid)
  })

  it("validates the public inputs", () => {
    expect(courseZodSchemas.getCourse.safeParse({ locale: I18N.SUPPORTED_LOCALE.PL_PL, slug: "the-walkthrough" }).success).toBe(true)
    expect(courseZodSchemas.localeInput.safeParse({ locale: "en-GB" }).success).toBe(false)
    expect(lessonZodSchemas.getLessonPlayback.safeParse({ courseSlug: "a", lessonSlug: "B" }).success).toBe(false)
    expect(lessonProgressZodSchemas.saveLessonProgress.safeParse({ completed: false, lessonId: "lesson", positionMs: -1 }).success).toBe(
      false,
    )
  })
})
