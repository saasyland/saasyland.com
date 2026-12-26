import { asc, isNotNull } from "drizzle-orm"
import { mkdtempDisposable } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, posix } from "node:path"
import process from "node:process"
import sharp from "sharp"
import * as zod from "zod"

import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"
import { downloadObject, listObjects, uploadObject } from "~/src/integrations/cloudflare-r2/r2.objects"
import { bucketName } from "~/src/integrations/cloudflare-workers/workers.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { COURSE_COVER_QUALITY, COURSE_COVER_WIDTHS } from "~/src/modules/course/course.constants"
import { COURSE_COVER_FORMATS, coverVariantKey } from "~/src/modules/course/course.cover"
import { course } from "~/src/modules/course/course.schema"
import { MEDIA_BINDING } from "~/src/modules/video/video.constants"

import { attemptAsync } from "~/src/lib/errors/result"
import { formatOfFile } from "~/src/lib/files/file-format"
import { APPLY_ARGUMENT, FAILURE_EXIT_CODE, parsedArguments } from "~/src/lib/programs/executables"

import { APP_SLUG } from "~/src/presentation/branding"

const PERCENT = 100

const [environment, apply] = parsedArguments({
  schema: zod.tuple([zod.enum(ENVIRONMENT), zod.literal(APPLY_ARGUMENT).optional()]),
  usage: `covers:backfill:<local|preview|production> [${APPLY_ARGUMENT}]`,
})

const bucket = bucketName({ binding: MEDIA_BINDING, mode: environment })
const quality = Math.round(COURSE_COVER_QUALITY * PERCENT)

interface CoverCopy {
  readonly key: string
  readonly width: number
}

const storedCovers = async (): Promise<string[]> => {
  const courses = await d1Database(environment)
    .select({ cover: course.cover })
    .from(course)
    .where(isNotNull(course.cover))
    .orderBy(asc(course.id))

  return courses.flatMap(({ cover }) => cover ?? [])
}

const missingCopies = async (cover: string): Promise<CoverCopy[]> => {
  const listed = await listObjects({ bucket, environment, prefix: `${posix.dirname(cover)}/` })

  const stored = new Set(listed.map(({ key }) => key))
  if (stored.has(cover)) {
    return COURSE_COVER_WIDTHS.map((width) => ({ key: coverVariantKey({ cover, width }), width })).filter(({ key }) => !stored.has(key))
  }

  throw new Error(`the full size is not in the ${bucket} bucket`)
}

const writeCopies = async ({
  copies,
  cover,
  type,
}: {
  readonly copies: readonly CoverCopy[]
  readonly cover: string
  readonly type: string
}): Promise<void> => {
  await using directory = await mkdtempDisposable(join(tmpdir(), `${APP_SLUG}-covers-`))

  const source = join(directory.path, posix.basename(cover))
  await downloadObject({ bucket, environment, file: source, key: cover })
  const { format } = await sharp(source).metadata()
  await Array.fromAsync(copies, async ({ key, width }) => {
    const file = join(directory.path, posix.basename(key))
    await sharp(source).resize({ width }).toFormat(format, { quality }).toFile(file)
    await uploadObject({ bucket, environment, file, key, type })
    process.stdout.write(`Wrote ${key}, ${width} px wide\n`)
  })
}

const copyCover = async (cover: string): Promise<number> => {
  const format = formatOfFile({ formats: COURSE_COVER_FORMATS, name: cover })
  if (!format) {
    throw new Error(`it is not a ${COURSE_COVER_FORMATS.map(({ extension }) => extension).join(" or ")} file`)
  }

  const copies = await missingCopies(cover)
  if (copies.length === 0) {
    process.stdout.write(`${cover}: every copy is stored\n`)

    return 0
  }

  if (apply === APPLY_ARGUMENT) {
    await writeCopies({ copies, cover, type: format.contentType })

    return copies.length
  }

  for (const { key, width } of copies) {
    process.stdout.write(`Would write ${key}, ${width} px wide\n`)
  }

  return copies.length
}

const backfillCover = async (cover: string): Promise<number> => {
  const copied = await attemptAsync(() => copyCover(cover))

  if (copied.ok) {
    return copied.value
  }

  process.stdout.write(`${cover}: ${copied.error.message}\n`)
  process.exitCode = FAILURE_EXIT_CODE

  return 0
}

const backfill = async (): Promise<void> => {
  process.stdout.write(
    `Looking for the ${COURSE_COVER_WIDTHS.join(", ")} px objects of every course cover in the ${bucket} bucket (${environment}); a missing copy is made from the full size at quality ${quality}\n`,
  )

  const covers = await storedCovers()
  const written = await Array.fromAsync(covers, (cover) => backfillCover(cover))
  const copies = written.reduce((total, count) => total + count, 0)

  if (apply === APPLY_ARGUMENT) {
    process.stdout.write(`Wrote ${copies} copies of ${covers.length} covers. Every object that was already stored is left as it was.\n`)

    return
  }

  process.stdout.write(
    `Dry run: ${copies} copies of ${covers.length} covers would be written. Run it again with ${APPLY_ARGUMENT} to write them.\n`,
  )
}

await backfill()
