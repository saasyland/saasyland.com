import { eq, isNull } from "drizzle-orm"
import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { v7 } from "uuid"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import {
  COURSE_COVER_STORED_TYPES,
  COURSE_COVER_WIDTHS,
  COURSE_CURRICULUM_FILE,
  COURSE_IMPORT,
} from "~/src/modules/course/course.constants"
import { coverObjectKey, coverVariantKey } from "~/src/modules/course/course.cover"
import { readCourseDocument } from "~/src/modules/course/course.document"
import { applyCourseImport, importSummary, planCourseImport } from "~/src/modules/course/course.import"
import { course } from "~/src/modules/course/course.schema"

const COVERS = "content/courses/covers"
const COVER_EXTENSION = "webp"

export const seedLocalCurriculum = async (file: string = COURSE_CURRICULUM_FILE): Promise<string> => {
  const read = readCourseDocument(await readFile(file, "utf8"))
  if (read.outcome === COURSE_IMPORT.INVALID) {
    throw new Error(`${file} is not a course file this version can import: ${JSON.stringify(read.problems)}`)
  }

  const plan = await planCourseImport({ document: read.document, removeMissing: false })
  await applyCourseImport(plan)

  const { tallies, warnings } = importSummary(plan)
  const counts = Object.entries(tallies).map(([entity, { create, unchanged, update }]) => `${entity} +${create} ~${update} =${unchanged}`)

  return `Curriculum from ${file}: ${counts.join(", ")}; ${warnings.length} missing videos`
}

export const seedLocalCovers = async (env: Cloudflare.Env): Promise<string> => {
  const uncovered = await db.select({ id: course.id, slug: course.slug }).from(course).where(isNull(course.cover))
  const covered = uncovered
    .map(({ id, slug }) => ({ id, source: join(COVERS, `${slug}.${COVER_EXTENSION}`) }))
    .filter(({ source }) => existsSync(source))

  await Promise.all(
    covered.map(async ({ id, source }) => {
      const cover = coverObjectKey({ courseId: id, coverId: v7(), extension: COVER_EXTENSION })
      await Promise.all(
        COURSE_COVER_WIDTHS.map(async (width) =>
          env.MEDIA.put(coverVariantKey({ cover, width }), await readFile(coverVariantKey({ cover: source, width })), {
            httpMetadata: { contentType: COURSE_COVER_STORED_TYPES[COVER_EXTENSION] },
          }),
        ),
      )
      await db.update(course).set({ cover }).where(eq(course.id, id))
    }),
  )

  return `Covers from ${COVERS}: ${covered.length} courses`
}
