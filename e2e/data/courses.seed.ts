import { readdir, stat } from "node:fs/promises"
import { join, relative } from "node:path"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSE } from "~/src/modules/course/course.constants"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { attachmentContentType, attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { VIDEO } from "~/src/modules/video/video.constants"
import { mediaContentType, videoObjectKey } from "~/src/modules/video/video.utils"

import { TEST_COURSE, TEST_LESSONS, TEST_MATERIALS } from "~/e2e/data/courses"
import { SQL_NULL, json, literal } from "~/e2e/data/seed"
import { TABLE_ROWS } from "~/e2e/data/table-rows"
import { TEST_VIDEO, TEST_VIDEOS } from "~/e2e/data/videos"
import type { E2e } from "~/e2e/e2e.types"

const listFixtureFiles = async (): Promise<string[]> => {
  const entries = await readdir(TEST_VIDEO.fixture, { recursive: true, withFileTypes: true })

  return entries.filter((entry) => entry.isFile()).map((entry) => relative(TEST_VIDEO.fixture, join(entry.parentPath, entry.name)))
}

const servedType = ({
  contentType,
  file,
}: {
  readonly contentType: (file: string) => string | undefined
  readonly file: string
}): string => {
  const type = contentType(file)
  if (type) {
    return type
  }

  throw new Error(`The fixture contains a file the Worker would not serve: ${file}`)
}

const materialObject = (material: (typeof TEST_MATERIALS)[number]): E2e["seedObject"][] => {
  if (material.kind === LESSON_ATTACHMENT.KIND.LINK) {
    return []
  }

  return [
    {
      binding: VIDEO.MEDIA.BINDING,
      file: material.file,
      key: attachmentObjectKey({ attachmentId: material.id, fileName: material.fileName }),
      metadata: {},
      type: servedType({ contentType: attachmentContentType, file: material.fileName }),
    },
  ]
}

const materialStatement = async ({
  material,
  position,
}: {
  readonly material: (typeof TEST_MATERIALS)[number]
  readonly position: number
}): Promise<string> => {
  if (material.kind === LESSON_ATTACHMENT.KIND.LINK) {
    return `INSERT INTO lesson_attachment (id, lesson_id, position, title, kind, url) VALUES (${literal(material.id)}, ${literal(material.lessonId)}, ${position}, ${json(material.title)}, ${literal(material.kind)}, ${literal(material.url)}) ON CONFLICT(id) DO UPDATE SET title = excluded.title, url = excluded.url;`
  }

  const { size } = await stat(material.file)
  const objectKey = attachmentObjectKey({ attachmentId: material.id, fileName: material.fileName })
  const contentType = servedType({ contentType: attachmentContentType, file: material.fileName })

  return `INSERT INTO lesson_attachment (id, lesson_id, position, title, kind, object_key, size_bytes, content_type) VALUES (${literal(material.id)}, ${literal(material.lessonId)}, ${position}, ${json(material.title)}, ${literal(material.kind)}, ${literal(objectKey)}, ${size}, ${literal(contentType)}) ON CONFLICT(id) DO UPDATE SET title = excluded.title, object_key = excluded.object_key, size_bytes = excluded.size_bytes;`
}

const lessonStatement = ({ lesson, position }: { readonly lesson: (typeof TEST_LESSONS)[number]; readonly position: number }): string => {
  const { access, chapterId, description, id, keyMoments, slug, summary, title } = lesson

  return `INSERT INTO lesson (id, course_id, chapter_id, slug, access, status, position, title, summary, description, key_moments, video_id) VALUES (${literal(id)}, ${literal(TEST_COURSE.id)}, ${literal(chapterId)}, ${literal(slug)}, ${literal(access)}, ${literal(LESSON.STATUS.PUBLISHED)}, ${position}, ${json(title)}, ${json(summary)}, ${json(description)}, ${json(keyMoments)}, ${"videoId" in lesson ? literal(lesson.videoId) : SQL_NULL}) ON CONFLICT(id) DO UPDATE SET chapter_id = excluded.chapter_id, access = excluded.access, position = excluded.position, description = excluded.description, key_moments = excluded.key_moments, video_id = excluded.video_id;`
}

export const coursesSeed = async (): Promise<E2e["seed"]> => {
  const files = await listFixtureFiles()
  const sizes = await Promise.all(files.map((file) => stat(join(TEST_VIDEO.fixture, file))))
  const sizeBytes = sizes.reduce((total, { size }) => total + size, 0)

  return {
    objects: [
      ...TEST_VIDEOS.flatMap(({ id }) =>
        files.map((file): E2e["seedObject"] => ({
          binding: VIDEO.MEDIA.BINDING,
          file: join(TEST_VIDEO.fixture, file),
          key: videoObjectKey({ file, videoId: id }),
          metadata: {},
          type: servedType({ contentType: mediaContentType, file }),
        })),
      ),
      ...TEST_MATERIALS.flatMap((material) => materialObject(material)),
    ],
    statements: [
      ...TEST_VIDEOS.map(
        ({ captionLocales, durationMs, height, id, title, width }) =>
          `INSERT INTO video (id, title, duration_ms, width, height, size_bytes, caption_locales) VALUES (${literal(id)}, ${literal(title)}, ${durationMs}, ${width}, ${height}, ${sizeBytes}, ${json(captionLocales)}) ON CONFLICT(id) DO UPDATE SET title = excluded.title, size_bytes = excluded.size_bytes, caption_locales = excluded.caption_locales;`,
      ),
      `INSERT INTO course (id, slug, kind, status, level, icon, title, summary, outcomes, prerequisites) VALUES (${literal(TEST_COURSE.id)}, ${literal(TEST_COURSE.slug)}, ${literal(TEST_COURSE.kind)}, ${literal(COURSE.STATUS.PUBLISHED)}, ${literal(TEST_COURSE.level)}, ${literal(TEST_COURSE.icon)}, ${json(TEST_COURSE.title)}, ${json(TEST_COURSE.summary)}, ${json(TEST_COURSE.outcomes)}, ${json(TEST_COURSE.prerequisites)}) ON CONFLICT(id) DO UPDATE SET title = excluded.title, summary = excluded.summary, status = excluded.status, level = excluded.level, icon = excluded.icon, outcomes = excluded.outcomes, prerequisites = excluded.prerequisites;`,
      ...TABLE_ROWS.map(
        ({ date, name, slug }, index) =>
          `INSERT INTO course (id, slug, status, position, title, summary, created_at, updated_at) VALUES (${literal(slug)}, ${literal(slug)}, ${literal(COURSE.STATUS.DRAFT)}, ${index + 1}, ${json({ [I18N.DEFAULT_LOCALE]: name })}, ${json({ [I18N.DEFAULT_LOCALE]: name })}, ${date}, ${date}) ON CONFLICT(id) DO NOTHING;`,
      ),
      ...TEST_COURSE.chapters.map(
        (chapter, position) =>
          `INSERT INTO chapter (id, course_id, position, title, summary) VALUES (${literal(chapter.id)}, ${literal(TEST_COURSE.id)}, ${position}, ${json(chapter.title)}, ${json(chapter.summary)}) ON CONFLICT(id) DO UPDATE SET position = excluded.position, title = excluded.title, summary = excluded.summary;`,
      ),
      ...TEST_LESSONS.map((lesson, position) => lessonStatement({ lesson, position })),
      ...(await Promise.all(TEST_MATERIALS.map((material, position) => materialStatement({ material, position })))),
    ],
  }
}
