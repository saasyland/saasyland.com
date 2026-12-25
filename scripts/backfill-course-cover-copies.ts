import { asc, isNotNull } from "drizzle-orm"
import { mkdtempDisposable } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, posix } from "node:path"
import process from "node:process"
import sharp from "sharp"
import * as zod from "zod"

import { bucketName } from "~/src/platform/cloudflare-config"
import { D1_ENVIRONMENTS, executeD1, inline, sqlBuilder } from "~/src/platform/d1-execute"
import { FAILURE_EXIT_CODE, scriptArguments } from "~/src/platform/executables"
import { downloadObject, listObjects, uploadObject } from "~/src/platform/r2-objects"

import { COURSE_COVER_FORMATS, COURSE_COVER_QUALITY, COURSE_COVER_WIDTHS, coverVariantKey } from "~/src/modules/course/course.cover"
import { course } from "~/src/modules/course/course.schema"
import { MEDIA_BINDING } from "~/src/modules/video/video.constants"

import { formatOfFile } from "~/src/lib/file-format"
import { attemptAsync } from "~/src/lib/result"

const APPLY_FLAG = "--apply"
const PERCENT = 100
const USAGE = `Usage: bun run covers:backfill:<local|preview|production> [${APPLY_FLAG}]`

const environmentSchema = zod.enum(D1_ENVIRONMENTS)
const argumentsSchema = zod.union([zod.tuple([environmentSchema]), zod.tuple([environmentSchema, zod.literal(APPLY_FLAG)])])
const coverSchema = zod.object({ cover: zod.string() })

const parsedArguments = argumentsSchema.safeParse(scriptArguments())
if (!parsedArguments.success) {
  throw new Error(USAGE)
}

const [environment, flag] = parsedArguments.data
const apply = flag === APPLY_FLAG
const bucket = bucketName({ binding: MEDIA_BINDING, mode: environment })
const quality = Math.round(COURSE_COVER_QUALITY * PERCENT)

interface CoverCopy {
  readonly key: string
  readonly width: number
}

const storedCovers = async (): Promise<string[]> => {
  const query = sqlBuilder.select({ cover: course.cover }).from(course).where(isNotNull(course.cover)).orderBy(asc(course.id)).toSQL()
  const results = await executeD1({ environment, statements: [inline(query)] })

  return results.flat().map((row) => coverSchema.parse(row).cover)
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
  await using directory = await mkdtempDisposable(join(tmpdir(), "saasyland-covers-"))

  const source = join(directory.path, posix.basename(cover))
  await downloadObject({ bucket, environment, file: source, key: cover })
  const { format } = await sharp(source).metadata()
  await Array.fromAsync(copies, async ({ key, width }) => {
    const file = join(directory.path, posix.basename(key))
    await sharp(source).resize({ width }).toFormat(format, { quality }).toFile(file)
    await uploadObject({ bucket, environment, file, key, type })
    process.stdout.write(`Wrote ${key}, ${String(width)} px wide\n`)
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

  if (apply) {
    await writeCopies({ copies, cover, type: format.contentType })

    return copies.length
  }

  for (const { key, width } of copies) {
    process.stdout.write(`Would write ${key}, ${String(width)} px wide\n`)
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
    `Looking for the ${COURSE_COVER_WIDTHS.join(", ")} px objects of every course cover in the ${bucket} bucket (${environment}); a missing copy is made from the full size at quality ${String(quality)}\n`,
  )

  const covers = await storedCovers()
  const written = await Array.fromAsync(covers, (cover) => backfillCover(cover))
  const copies = written.reduce((total, count) => total + count, 0)

  if (apply) {
    process.stdout.write(
      `Wrote ${String(copies)} copies of ${String(covers.length)} covers. Every object that was already stored is left as it was.\n`,
    )

    return
  }

  process.stdout.write(
    `Dry run: ${String(copies)} copies of ${String(covers.length)} covers would be written. Run it again with ${APPLY_FLAG} to write them.\n`,
  )
}

await backfill()
