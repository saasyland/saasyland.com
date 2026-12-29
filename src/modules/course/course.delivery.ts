import "@tanstack/react-start/server-only"

import { and, eq } from "drizzle-orm"

import { serveStoredImage } from "~/src/integrations/cloudflare-r2/r2.delivery"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SEO } from "~/src/modules/_core/constants/seo"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import type { Seo } from "~/src/modules/_core/types/seo"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE } from "~/src/modules/course/course.constants"
import { COURSE_COVER_FORMATS } from "~/src/modules/course/course.cover"
import { course } from "~/src/modules/course/course.schema"
import { coursePath, lessonPath } from "~/src/modules/course/course.utils"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { isBeingRecorded, isFreePreview } from "~/src/modules/lesson/lesson.utils"
import { video } from "~/src/modules/video/video.schema"
import { playableVideo } from "~/src/modules/video/video.server"

import { emptyResponse } from "~/src/lib/http/http"
import { buildSitemap, localizedSitemapPages, newestModified } from "~/src/lib/seo/sitemap"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const COVER_PATH = new URLPattern({
  pathname: String.raw`${STATIC_FILES.PATH_PREFIX.COURSE_COVER}/:courseId([0-9a-f\-]{36})/:file([0-9a-f\-]{36}(?:-\d{1,4})?\.[a-z]{3,4})`,
})

export const serveCover = ({ request }: { readonly request: Request }): Promise<Response> =>
  serveStoredImage({ cacheName: COURSE.COVER.EDGE_CACHE_NAME, formats: COURSE_COVER_FORMATS, pattern: COVER_PATH, request })

const publishedCourse = eq(course.status, COURSE.STATUS.PUBLISHED)

const readPublishedCourses = () =>
  db.select({ id: course.id, slug: course.slug, updatedAt: course.updatedAt }).from(course).where(publishedCourse)

const readPublishedChapters = () =>
  db
    .select({ courseId: chapter.courseId, updatedAt: chapter.updatedAt })
    .from(chapter)
    .innerJoin(course, eq(course.id, chapter.courseId))
    .where(publishedCourse)

const readPublishedLessons = () =>
  db
    .select({
      access: lesson.access,
      courseId: lesson.courseId,
      durationMs: video.durationMs,
      format: lesson.format,
      slug: lesson.slug,
      updatedAt: lesson.updatedAt,
      videoUpdatedAt: video.updatedAt,
    })
    .from(lesson)
    .innerJoin(course, eq(course.id, lesson.courseId))
    .leftJoin(video, playableVideo)
    .where(and(publishedCourse, eq(lesson.status, LESSON.STATUS.PUBLISHED)))

const latest = (dates: readonly Date[]): Date => new Date(Math.max(...dates.map((date) => date.getTime())))

const lessonModified = ({ updatedAt, videoUpdatedAt }: Awaited<ReturnType<typeof readPublishedLessons>>[number]): Date =>
  latest([updatedAt, videoUpdatedAt ?? updatedAt])

const listCoursePages = async (): Promise<Seo["sitemapPage"][]> => {
  const [courses, chapters, lessons] = await Promise.all([readPublishedCourses(), readPublishedChapters(), readPublishedLessons()])
  const chaptersByCourse = Map.groupBy(chapters, (entry) => entry.courseId)
  const lessonsByCourse = Map.groupBy(lessons, (entry) => entry.courseId)

  const pages = courses.map((entry) => {
    const courseLessons = lessonsByCourse.get(entry.id) ?? []
    const pathname = coursePath(entry.slug)

    const modified = latest([
      entry.updatedAt,
      ...(chaptersByCourse.get(entry.id) ?? []).map((part) => part.updatedAt),
      ...courseLessons.map((part) => lessonModified(part)),
    ])

    return {
      lessons: courseLessons
        .filter((part) => isFreePreview({ access: part.access, recording: isBeingRecorded(part) }))
        .flatMap((part) =>
          localizedSitemapPages({
            baseUrl: APP_URL,
            modified: lessonModified(part),
            pathname: lessonPath({ course: entry.slug, lesson: part.slug }),
          }),
        ),
      modified,
      pages: localizedSitemapPages({ baseUrl: APP_URL, modified, pathname }),
    }
  })

  if (pages.length === 0) {
    return []
  }

  return [
    ...localizedSitemapPages({ baseUrl: APP_URL, modified: latest(pages.map(({ modified }) => modified)), pathname: ROUTES.COURSES.INDEX }),
    ...pages.flatMap((page) => page.pages),
    ...pages.flatMap((page) => page.lessons),
  ]
}

export const coursePagesModified = async (): Promise<string | undefined> => newestModified(await listCoursePages())

export const serveCourseSitemap = async ({ request }: { readonly request: Request }): Promise<Response> => {
  const headers = { [HTTP.HEADER.CACHE_CONTROL]: HTTP.CACHE_CONTROL.HOURLY, "Content-Type": SEO.SITEMAP_CONTENT_TYPE }
  if (request.method === HTTP.METHOD.HEAD) {
    return emptyResponse({ headers, status: HTTP.STATUS.OK })
  }

  return new Response(buildSitemap(await listCoursePages()), { headers })
}
