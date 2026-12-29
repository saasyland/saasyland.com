import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { type SQL, and, asc, eq, inArray, sql } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { anyTranslationContains, containsText } from "~/src/integrations/drizzle-orm/drizzle.search"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { localize, localizeList } from "~/src/modules/_core/utils/localized-text"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { coverObjectKeys } from "~/src/modules/course/course.cover"
import { course } from "~/src/modules/course/course.schema"
import type { Course } from "~/src/modules/course/course.types"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { hasLessonAccess, mustConfirmEmail } from "~/src/modules/lesson/lesson.access"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { isBeingRecorded } from "~/src/modules/lesson/lesson.utils"
import type { User } from "~/src/modules/user/user.types"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import { video } from "~/src/modules/video/video.schema"
import { playableVideo } from "~/src/modules/video/video.server"

export const removeCoverObjects = async (cover: string | null): Promise<void> => {
  if (cover) {
    await env.MEDIA.delete(coverObjectKeys(cover))
  }
}

export const titleOrSlugContains = (text?: string): SQL[] => {
  if (text) {
    return [sql`(${anyTranslationContains({ column: course.title, text })} or ${containsText({ column: course.slug, text })})`]
  }

  return []
}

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

const readChapters = (courseId: Course["select"]["id"]) =>
  db.select().from(chapter).where(eq(chapter.courseId, courseId)).orderBy(asc(chapter.position), asc(chapter.id))

const readLessons = (courseId: Course["select"]["id"]) =>
  db
    .select({
      access: lesson.access,
      captionLocales: video.captionLocales,
      chapterId: lesson.chapterId,
      durationMs: video.durationMs,
      format: lesson.format,
      id: lesson.id,
      slug: lesson.slug,
      summary: lesson.summary,
      title: lesson.title,
    })
    .from(lesson)
    .leftJoin(video, playableVideo)
    .where(and(eq(lesson.courseId, courseId), eq(lesson.status, LESSON.STATUS.PUBLISHED)))
    .orderBy(asc(lesson.position), asc(lesson.id))

const readMaterials = (courseId: Course["select"]["id"]): Promise<number> => {
  const published = and(eq(lesson.courseId, courseId), eq(lesson.status, LESSON.STATUS.PUBLISHED))
  const lessons = db.select({ id: lesson.id }).from(lesson).where(published)

  return db.$count(lessonAttachment, inArray(lessonAttachment.lessonId, lessons))
}

const readProgress = ({ courseId, userId }: { readonly courseId: Course["select"]["id"]; readonly userId: User["select"]["id"] }) =>
  db
    .select({ completedAt: lessonProgress.completedAt, lessonId: lessonProgress.lessonId, positionMs: lessonProgress.positionMs })
    .from(lessonProgress)
    .innerJoin(lesson, eq(lesson.id, lessonProgress.lessonId))
    .where(and(eq(lessonProgress.userId, userId), eq(lesson.courseId, courseId)))

export const readCourseOutline = async ({
  locale,
  row,
  viewer,
}: {
  readonly locale: I18n["locale"]
  readonly row: Course["select"]
  readonly viewer: Lesson["viewer"] | undefined
}) => {
  const [chapters, lessons, materials, progress] = await Promise.all([
    readChapters(row.id),
    readLessons(row.id),
    readMaterials(row.id),
    viewer ? readProgress({ courseId: row.id, userId: viewer.userId }) : [],
  ])

  const progressByLesson = new Map(progress.map((entry) => [entry.lessonId, entry]))

  const lessonsByChapter = Map.groupBy(
    lessons.map((entry) => ({
      access: entry.access,
      captioned: (entry.captionLocales?.length ?? 0) > 0,
      chapterId: entry.chapterId,
      completed: Boolean(progressByLesson.get(entry.id)?.completedAt),
      durationMs: entry.durationMs,
      format: entry.format,
      id: entry.id,
      locked: !hasLessonAccess({ access: entry.access, viewer }),
      positionMs: progressByLesson.get(entry.id)?.positionMs ?? 0,
      recording: isBeingRecorded(entry),
      slug: entry.slug,
      summary: localize({ locale, text: entry.summary }),
      title: localize({ locale, text: entry.title }),
    })),
    (entry) => entry.chapterId,
  )

  return {
    chapters: chapters.map((entry) => ({
      id: entry.id,
      lessons: lessonsByChapter.get(entry.id) ?? [],
      summary: localize({ locale, text: entry.summary }),
      title: localize({ locale, text: entry.title }),
    })),
    course: {
      cover: row.cover,
      icon: row.icon,
      id: row.id,
      kind: row.kind,
      level: row.level,
      materials,
      outcomes: localizeList({ list: row.outcomes, locale }),
      prerequisites: localizeList({ list: row.prerequisites, locale }),
      slug: row.slug,
      summary: localize({ locale, text: row.summary }),
      title: localize({ locale, text: row.title }),
    },
    viewer: { mustConfirmEmail: mustConfirmEmail(viewer), signedIn: Boolean(viewer) },
  }
}
