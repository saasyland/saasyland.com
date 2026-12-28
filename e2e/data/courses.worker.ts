import { eq } from "drizzle-orm"
import { drizzle } from "drizzle-orm/d1"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ORDERING } from "~/src/modules/_core/constants/ordering"
import { TIME } from "~/src/modules/_core/constants/time"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"
import { nextPosition } from "~/src/modules/_core/utils/ordering"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { course } from "~/src/modules/course/course.schema"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { signDownload } from "~/src/modules/lesson-attachment/lesson-attachment.download"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { attachmentContentType, attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { finishEncodingQueries, queuedUploadsQuery } from "~/src/modules/video-upload/video-upload.encoder"
import { videoTitle } from "~/src/modules/video-upload/video-upload.utils"
import { VIDEO } from "~/src/modules/video/video.constants"
import { createPlayback } from "~/src/modules/video/video.playback"
import type { Video } from "~/src/modules/video/video.types"
import { videoDirectory } from "~/src/modules/video/video.utils"
import { videoZodSchemas } from "~/src/modules/video/video.zod"

import { BUILT_COURSE_PATH, TEST_WORKBOOK } from "~/e2e/data/courses"
import { TEST_VIDEO } from "~/e2e/data/videos"
import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"

const signedBefore = ({ now, ttlSeconds }: { readonly now: number; readonly ttlSeconds: number }): number =>
  now - (ttlSeconds + TIME.SECONDS_PER_HOUR) * TIME.MILLISECONDS_PER_SECOND

const signedPaths = async ({
  download,
  playback,
  secret,
}: {
  readonly download: number
  readonly playback: number
  readonly secret: string
}) => {
  const stream = await createPlayback({
    now: playback,
    secret,
    video: { captionLocales: [...TEST_VIDEO.captionLocales], id: TEST_VIDEO.id },
  })

  return {
    download: await signDownload({
      attachmentId: TEST_WORKBOOK.id,
      now: download,
      objectKey: attachmentObjectKey({ attachmentId: TEST_WORKBOOK.id, fileName: TEST_WORKBOOK.fileName }),
      secret,
    }),
    playlist: stream.src,
  }
}

const copyObject = async ({
  bucket,
  from,
  to,
}: {
  readonly bucket: R2Bucket
  readonly from: string
  readonly to: string
}): Promise<number> => {
  const object = await bucket.get(from)
  if (object) {
    const httpMetadata = new Headers()
    object.writeHttpMetadata(httpMetadata)
    await bucket.put(to, object.body, { httpMetadata })

    return object.size
  }

  throw new Error(`The test bucket has no object at ${from}`)
}

const copyFixture = async ({
  bucket,
  videoId,
}: {
  readonly bucket: R2Bucket
  readonly videoId: Video["select"]["id"]
}): Promise<number> => {
  const source = videoDirectory(TEST_VIDEO.id)
  const { objects } = await bucket.list({ prefix: source })
  const copies = objects.map(({ key }) => copyObject({ bucket, from: key, to: `${videoDirectory(videoId)}${key.slice(source.length)}` }))

  const sizes = await Promise.all(copies)

  return sizes.reduce((total, size) => total + size, 0)
}

const localized = (text: string): LocalizedText["localizedText"] => ({ [I18N.DEFAULT_LOCALE]: text })

const buildMaterial = async ({
  bucket,
  lessonId,
  position,
  title,
}: Pick<LessonAttachment["select"], "lessonId" | "position"> & { readonly bucket: R2Bucket; readonly title: string }) => {
  const id = crypto.randomUUID()
  const objectKey = attachmentObjectKey({ attachmentId: id, fileName: TEST_WORKBOOK.fileName })
  const sizeBytes = await copyObject({
    bucket,
    from: attachmentObjectKey({ attachmentId: TEST_WORKBOOK.id, fileName: TEST_WORKBOOK.fileName }),
    to: objectKey,
  })

  return {
    contentType: attachmentContentType(TEST_WORKBOOK.fileName),
    id,
    kind: LESSON_ATTACHMENT.KIND.FILE,
    lessonId,
    objectKey,
    position,
    sizeBytes,
    title: localized(title),
  }
}

const buildCourse = async ({
  built,
  env: { DB, MEDIA },
}: {
  readonly built: E2e["builtCourse"]
  readonly env: Cloudflare.Env
}): Promise<void> => {
  const database = drizzle(DB)
  const { chapters, id: courseId, slug, status, title } = built
  const lessons = chapters.flatMap((parent) =>
    parent.lessons.map((entry, index) => ({ ...entry, chapterId: parent.id, position: index + ORDERING.FIRST_POSITION })),
  )
  const [positions, materials] = await Promise.all([
    database.select({ position: course.position }).from(course),
    Promise.all(
      lessons.flatMap((entry) =>
        entry.materials.map((material, index) =>
          buildMaterial({ bucket: MEDIA, lessonId: entry.id, position: index + ORDERING.FIRST_POSITION, title: material }),
        ),
      ),
    ),
  ])

  await database.batch([
    database
      .insert(course)
      .values({ id: courseId, position: nextPosition(positions), slug, status, summary: localized(title), title: localized(title) }),
    ...chapters.map((entry, index) =>
      database.insert(chapter).values({ courseId, id: entry.id, position: index + ORDERING.FIRST_POSITION, title: localized(entry.title) }),
    ),
    ...lessons.map((entry) =>
      database.insert(lesson).values({
        access: LESSON.ACCESS.PREVIEW,
        chapterId: entry.chapterId,
        courseId,
        id: entry.id,
        position: entry.position,
        slug: entry.slug,
        status: entry.status,
        summary: localized(entry.title),
        title: localized(entry.title),
      }),
    ),
    ...materials.map((material) => database.insert(lessonAttachment).values(material)),
  ])
}

const removeCourse = async ({ env: { DB, MEDIA }, slug }: { readonly env: Cloudflare.Env; readonly slug: string }): Promise<void> => {
  const database = drizzle(DB)
  const bySlug = eq(course.slug, slug)
  const materials = await database
    .select({ objectKey: lessonAttachment.objectKey })
    .from(lessonAttachment)
    .innerJoin(lesson, eq(lesson.id, lessonAttachment.lessonId))
    .innerJoin(course, eq(course.id, lesson.courseId))
    .where(bySlug)

  await database.delete(course).where(bySlug)
  await Promise.all(materials.flatMap(({ objectKey }) => (typeof objectKey === "string" ? [MEDIA.delete(objectKey)] : [])))
}

export const COURSES_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: BUILT_COURSE_PATH.BUILD,

    respond: async ({ env, url: { searchParams } }) => {
      const built = e2eZodSchemas.builtCourse.parse(JSON.parse(searchParams.get("course") ?? ""))
      await buildCourse({ built, env })

      return Response.json({ id: built.id })
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: BUILT_COURSE_PATH.REMOVE,

    respond: async ({ env, url: { searchParams } }) => {
      const slug = e2eZodSchemas.builtCourse.shape.slug.parse(searchParams.get("slug"))
      await removeCourse({ env, slug })

      return Response.json({ slug })
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/media/signed-paths",

    respond: async ({ env }) => {
      const now = Date.now()
      const secret = env.AUTH_SECRET

      return Response.json({
        current: await signedPaths({ download: now, playback: now, secret }),
        expired: await signedPaths({
          download: signedBefore({ now, ttlSeconds: LESSON_ATTACHMENT.DOWNLOAD_TTL_SECONDS }),
          playback: signedBefore({ now, ttlSeconds: VIDEO.PLAYBACK.TTL_SECONDS }),
          secret,
        }),
      })
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/videos/encode",

    respond: async ({ env }) => {
      const database = drizzle(env.DB)
      const uploads = await queuedUploadsQuery(database)
      const encoded = await Promise.all(
        uploads.map(async ({ fileName, id, lessonId, objectKey }) => {
          const sizeBytes = await copyFixture({ bucket: env.MEDIA, videoId: id })
          const row = videoZodSchemas.registerVideo.parse({ ...TEST_VIDEO, id, sizeBytes, title: videoTitle(fileName) })
          await database.batch([...finishEncodingQueries({ database, lessonId, row })])
          await env.MEDIA.delete(objectKey)

          return id
        }),
      )

      return Response.json({ encoded })
    },
  },
] as const satisfies readonly E2e["workerEntry"][]
