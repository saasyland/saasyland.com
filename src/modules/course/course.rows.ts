import "@tanstack/react-start/server-only"

import { asc } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { chapter } from "~/src/modules/chapter/chapter.schema"
import { course } from "~/src/modules/course/course.schema"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import { video } from "~/src/modules/video/video.schema"

export const readCourseRows = async () => {
  const [courses, chapters, lessons, attachments, videos, uploads] = await db.batch([
    db.select().from(course).orderBy(asc(course.position), asc(course.id)),
    db.select().from(chapter).orderBy(asc(chapter.position), asc(chapter.id)),
    db.select().from(lesson).orderBy(asc(lesson.position), asc(lesson.id)),
    db.select().from(lessonAttachment).orderBy(asc(lessonAttachment.position), asc(lessonAttachment.id)),
    db.select({ id: video.id }).from(video),
    db.select().from(videoUpload),
  ])

  const attachmentsByLesson = Map.groupBy(attachments, ({ lessonId }) => lessonId)
  const uploadsByLesson = Map.groupBy(uploads, ({ lessonId }) => lessonId)

  const savedLessons = lessons.map((entry) =>
    Object.assign(entry, {
      attachments: attachmentsByLesson.get(entry.id) ?? [],
      uploads: uploadsByLesson.get(entry.id) ?? [],
    }),
  )

  const lessonsByChapter = Map.groupBy(savedLessons, ({ chapterId }) => chapterId)
  const savedChapters = chapters.map((entry) => Object.assign(entry, { lessons: lessonsByChapter.get(entry.id) ?? [] }))

  const chaptersByCourse = Map.groupBy(savedChapters, ({ courseId }) => courseId)
  const lessonsByCourse = Map.groupBy(savedLessons, ({ courseId }) => courseId)

  return {
    courses: courses.map((entry) =>
      Object.assign(entry, {
        chapters: chaptersByCourse.get(entry.id) ?? [],
        lessons: lessonsByCourse.get(entry.id) ?? [],
      }),
    ),
    videoIds: new Set(videos.map(({ id }) => id)),
  }
}
