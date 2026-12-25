import { env } from "cloudflare:workers"

import { type QueryClient, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, asc, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE_STATUS } from "~/src/modules/course/course.constants"
import { readCourseOutline } from "~/src/modules/course/course.outline"
import { course } from "~/src/modules/course/course.schema"
import type { Course } from "~/src/modules/course/course.types"
import { courseLessons, isPlayable, locateLesson } from "~/src/modules/course/course.utils"
import { LESSON_ATTACHMENT_KIND } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { signDownload } from "~/src/modules/lesson-attachment/lesson-attachment.download"
import { attachmentFileNameOf } from "~/src/modules/lesson-attachment/lesson-attachment.files"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { attachmentTarget } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { LESSON_FORMAT, LESSON_QUERY_KEYS, LESSON_STALE_MS, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import { playableVideo } from "~/src/modules/lesson/lesson.playable"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { recordPaidLessonOpened, recordsOpening, resolveStoredViewer } from "~/src/modules/lesson/lesson.viewer"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { createPlayback } from "~/src/modules/video/video.playback"
import { video } from "~/src/modules/video/video.schema"
import type { Video } from "~/src/modules/video/video.types"

import { withRequest } from "~/src/lib/with-request"

const readDetails = ({ courseId, lessonSlug }: { readonly courseId: string; readonly lessonSlug: string }) =>
  db
    .select({
      description: lesson.description,
      keyMoments: lesson.keyMoments,
      video: { captionLocales: video.captionLocales, id: video.id },
    })
    .from(lesson)
    .leftJoin(video, playableVideo)
    .where(and(eq(lesson.courseId, courseId), eq(lesson.slug, lessonSlug), eq(lesson.status, LESSON_STATUS.PUBLISHED)))
    .limit(1)

const readAttachments = ({ courseId, lessonSlug }: { readonly courseId: string; readonly lessonSlug: string }) =>
  db
    .select({ attachment: lessonAttachment })
    .from(lessonAttachment)
    .innerJoin(lesson, eq(lesson.id, lessonAttachment.lessonId))
    .where(and(eq(lesson.courseId, courseId), eq(lesson.slug, lessonSlug)))
    .orderBy(asc(lessonAttachment.position), asc(lessonAttachment.id))

interface AttachmentView {
  readonly attachment: LessonAttachment["select"]
  readonly locale: SupportedLocale
  readonly unlocked: boolean
}

const publicAttachment = async ({ attachment, locale, unlocked }: AttachmentView) => {
  const target = attachmentTarget(attachment)
  const title = localize({ locale, text: attachment.title })

  if (target.kind === LESSON_ATTACHMENT_KIND.LINK) {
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

  if (!unlocked) {
    return file
  }

  return {
    ...file,
    href: await signDownload({ attachmentId: attachment.id, now: Date.now(), objectKey: target.objectKey, secret: env.AUTH_SECRET }),
  }
}

interface LessonStream {
  readonly entry: Course["pageLesson"]
  readonly video: Pick<Video["select"], "captionLocales" | "id"> | null
}

const signStream = async ({ entry, video: stream }: LessonStream): Promise<{ readonly playback?: Video["playback"] }> => {
  if (!stream || !isPlayable(entry)) {
    return {}
  }

  return { playback: await createPlayback({ now: Date.now(), secret: env.AUTH_SECRET, video: stream }) }
}

export const getLesson = createServerFn({ method: "GET" })
  .middleware([withRequest])
  .validator((input: Lesson["getLesson"]) => lessonZodSchemas.getLesson.parse(input))
  .handler(async ({ data: { courseSlug, lessonSlug, locale, preload } }) => {
    const [row] = await db
      .select()
      .from(course)
      .where(and(eq(course.slug, courseSlug), eq(course.status, COURSE_STATUS.PUBLISHED)))
      .limit(1)

    if (!row) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    const viewer = await resolveStoredViewer()
    const [outline, [details], attachments] = await Promise.all([
      readCourseOutline({ course: row, locale, viewer }),
      readDetails({ courseId: row.id, lessonSlug }),
      readAttachments({ courseId: row.id, lessonSlug }),
    ])
    const { lesson: entry, next, previous } = locateLesson({ lessons: courseLessons(outline), slug: lessonSlug })

    if (!entry || !details) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    const withheld = preload && recordsOpening(entry, viewer)
    const shown = { ...entry, locked: entry.locked || withheld }
    const hidesText = shown.locked && shown.format === LESSON_FORMAT.TEXT
    const [lessonAttachments, stream] = await Promise.all([
      Promise.all(attachments.map(({ attachment }) => publicAttachment({ attachment, locale, unlocked: !shown.locked }))),
      signStream({ entry: shown, video: details.video }),
      ...(withheld ? [] : [recordPaidLessonOpened({ lesson: entry, viewer })]),
    ])

    return {
      ...outline,
      lesson: {
        ...entry,
        attachments: lessonAttachments,
        captionLocales: details.video?.captionLocales ?? [],
        description: hidesText ? "" : localize({ locale, text: details.description }),
        keyMoments: details.keyMoments.map(({ label, seconds }) => ({ label: localize({ locale, text: label }), seconds })),
      },
      next,
      previous,
      withheld,
      ...stream,
    }
  })

type LessonAddress = Omit<Lesson["getLesson"], "preload">

export const lessonQuery = (input: LessonAddress) =>
  queryOptions({
    queryFn: () => getLesson({ data: input }),
    queryKey: [...LESSON_QUERY_KEYS.DETAIL, input.locale, input.courseSlug, input.lessonSlug],
    staleTime: LESSON_STALE_MS,
  })

interface LessonLoad {
  readonly input: LessonAddress
  readonly preload: boolean
  readonly queryClient: QueryClient
}

export const loadLesson = async ({ input, preload, queryClient }: LessonLoad): Promise<Lesson["page"]> => {
  const query = lessonQuery(input)
  if (!preload) {
    return queryClient.query(query)
  }

  const held = queryClient.getQueryData(query.queryKey)
  if (held) {
    return held
  }

  const page = await getLesson({ data: { ...input, preload } })
  if (!page.withheld) {
    queryClient.setQueryData(query.queryKey, page)
  }

  return page
}
