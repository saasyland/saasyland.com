import { env } from "cloudflare:workers"

import { type QueryClient, queryOptions } from "@tanstack/react-query"
import { notFound } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { and, asc, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { HTTP } from "~/src/modules/_core/constants/http"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { readCourseOutline } from "~/src/modules/course/course.server"
import type { Course } from "~/src/modules/course/course.types"
import { courseLessons } from "~/src/modules/course/course.utils"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { signDownload } from "~/src/modules/lesson-attachment/lesson-attachment.download"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { attachmentTarget } from "~/src/modules/lesson-attachment/lesson-attachment.server"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { attachmentFileNameOf } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { opensPurchase } from "~/src/modules/lesson/lesson.access"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { resolveViewer } from "~/src/modules/lesson/lesson.server"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { isPlayable, locateLesson } from "~/src/modules/lesson/lesson.utils"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { recordLessonOpened } from "~/src/modules/license/use-cases/record-lesson-opened"
import { createPlayback } from "~/src/modules/video/video.playback"
import { video } from "~/src/modules/video/video.schema"
import { playableVideo } from "~/src/modules/video/video.server"
import type { Video } from "~/src/modules/video/video.types"

import { withRequest } from "~/src/lib/http/with-request"

const readDetails = ({ courseId, lessonSlug }: { readonly courseId: Course["select"]["id"]; readonly lessonSlug: string }) =>
  db
    .select({
      description: lesson.description,
      keyMoments: lesson.keyMoments,
      video: { captionLocales: video.captionLocales, id: video.id },
    })
    .from(lesson)
    .leftJoin(video, playableVideo)
    .where(and(eq(lesson.courseId, courseId), eq(lesson.slug, lessonSlug), eq(lesson.status, LESSON.STATUS.PUBLISHED)))
    .limit(1)

const readAttachments = ({ courseId, lessonSlug }: { readonly courseId: Course["select"]["id"]; readonly lessonSlug: string }) =>
  db
    .select({ attachment: lessonAttachment })
    .from(lessonAttachment)
    .innerJoin(lesson, eq(lesson.id, lessonAttachment.lessonId))
    .where(and(eq(lesson.courseId, courseId), eq(lesson.slug, lessonSlug)))
    .orderBy(asc(lessonAttachment.position), asc(lessonAttachment.id))

const publicAttachment = async ({
  attachment,
  locale,
  unlocked,
}: {
  readonly attachment: LessonAttachment["select"]
  readonly locale: I18n["locale"]
  readonly unlocked: boolean
}) => {
  const target = attachmentTarget(attachment)
  const title = localize({ locale, text: attachment.title })

  if (target.kind === LESSON_ATTACHMENT.KIND.LINK) {
    const link = { href: undefined, id: attachment.id, kind: target.kind, title }

    return unlocked ? { ...link, href: target.url } : link
  }

  const file = {
    contentType: target.contentType,
    fileName: attachmentFileNameOf(target.objectKey),
    href: undefined,
    id: attachment.id,
    kind: target.kind,
    sizeBytes: target.sizeBytes,
    title,
  }

  if (unlocked) {
    return {
      ...file,
      href: await signDownload({ attachmentId: attachment.id, now: Date.now(), objectKey: target.objectKey, secret: env.AUTH_SECRET }),
    }
  }

  return file
}

const signStream = async (stream: {
  readonly entry: Course["pageLesson"]
  readonly video: Pick<Video["select"], "captionLocales" | "id"> | null
}): Promise<{ readonly playback?: Video["playback"] }> => {
  if (stream.video && isPlayable(stream.entry)) {
    return { playback: await createPlayback({ now: Date.now(), secret: env.AUTH_SECRET, video: stream.video }) }
  }

  return {}
}

export const getLesson = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRequest])
  .validator((input: Lesson["getLesson"]) => lessonZodSchemas.getLesson.parse(input))
  .handler(async ({ context, data: { courseSlug, lessonSlug, locale, preload } }) => {
    const [row] = await db
      .select()
      .from(course)
      .where(and(eq(course.slug, courseSlug), eq(course.status, COURSE.STATUS.PUBLISHED)))
      .limit(1)

    if (!row) {
      throw notFound()
    }

    const viewer = await resolveViewer({ headers: context.requestHeaders, query: { disableCookieCache: true } })

    const [outline, [details], attachments] = await Promise.all([
      readCourseOutline({ locale, row, viewer }),
      readDetails({ courseId: row.id, lessonSlug }),
      readAttachments({ courseId: row.id, lessonSlug }),
    ])

    const located = locateLesson({ lessons: courseLessons(outline), slug: lessonSlug })

    if (located.lesson && details) {
      const withheld = preload && opensPurchase({ access: located.lesson.access, viewer })
      const shown = { ...located.lesson, locked: located.lesson.locked || withheld }
      const hidesText = shown.locked && shown.format === LESSON.FORMAT.TEXT

      const [lessonAttachments, stream] = await Promise.all([
        Promise.all(attachments.map(({ attachment }) => publicAttachment({ attachment, locale, unlocked: !shown.locked }))),
        signStream({ entry: shown, video: details.video }),
        ...(withheld ? [] : [recordLessonOpened({ lesson: located.lesson, viewer })]),
      ])

      return {
        ...outline,
        lesson: {
          ...located.lesson,
          attachments: lessonAttachments,
          captionLocales: details.video?.captionLocales ?? [],
          description: hidesText ? "" : localize({ locale, text: details.description }),
          keyMoments: details.keyMoments.map(({ label, seconds }) => ({ label: localize({ locale, text: label }), seconds })),
        },
        next: located.next,
        previous: located.previous,
        withheld,
        ...stream,
      }
    }

    throw notFound()
  })

export const lessonQuery = ({ courseSlug, lessonSlug, locale }: Omit<Lesson["getLesson"], "preload">) =>
  queryOptions({
    queryFn: () => getLesson({ data: { courseSlug, lessonSlug, locale } }),
    queryKey: [...LESSON.QUERY_KEYS.DETAIL, locale, courseSlug, lessonSlug],
    staleTime: LESSON.STALE_MS,
  })

export const loadLesson = async ({
  input: { courseSlug, lessonSlug, locale },
  preload,
  queryClient,
}: {
  readonly input: Omit<Lesson["getLesson"], "preload">
  readonly preload: boolean
  readonly queryClient: QueryClient
}): Promise<Lesson["page"]> => {
  const query = lessonQuery({ courseSlug, lessonSlug, locale })

  if (!preload) {
    return queryClient.query(query)
  }

  const held = queryClient.getQueryData(query.queryKey)
  if (held) {
    return held
  }

  const page = await queryClient.query({
    gcTime: 0,
    queryFn: () => getLesson({ data: { courseSlug, lessonSlug, locale, preload: true } }),
    queryKey: [...LESSON.QUERY_KEYS.PRELOAD, locale, courseSlug, lessonSlug],
  })

  if (!page.withheld) {
    queryClient.setQueryData(query.queryKey, page)
  }

  return page
}
