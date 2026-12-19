import { type SQL, type SQLChunk, eq, getTableColumns, inArray, ne, sql } from "drizzle-orm"
import { SQLiteSyncDialect, type SQLiteTable } from "drizzle-orm/sqlite-core"
import process from "node:process"
import * as zod from "zod"

import { type D1Environment, executeD1, inline } from "~/src/platform/d1-execute"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { COURSE_STATUS } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { LESSON_ATTACHMENT_KIND } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { lesson } from "~/src/modules/lesson/lesson.schema"

const SOURCE = ENVIRONMENT.PRODUCTION
const TARGET = ENVIRONMENT.PREVIEW
const ID = "id"

const cellSchema = zod.union([zod.string(), zod.number(), zod.null()])
const rowSchema = zod.record(zod.string(), cellSchema)
const rowsSchema = zod.array(rowSchema)
const idsSchema = zod.array(zod.object({ id: zod.string() }))
const slugsSchema = zod.array(zod.object({ id: zod.string(), slug: zod.string() }))
const countSchema = zod.tuple([zod.object({ count: zod.number() })])

type Row = zod.infer<typeof rowSchema>

const dialect = new SQLiteSyncDialect()

const statement = (query: SQL): string => `${inline(dialect.sqlToQuery(query))};`

const selectRows = ({ table, where }: { readonly table: SQLiteTable; readonly where: SQL }): string =>
  statement(sql`select * from ${table} where ${where}`)

const selectIds = ({ table, where }: { readonly table: SQLiteTable; readonly where: SQL }): string =>
  statement(sql`select ${sql.identifier(ID)} from ${table} where ${where}`)

const countRows = ({ table, where }: { readonly table: SQLiteTable; readonly where: SQL }): string =>
  statement(sql`select count(*) as count from ${table} where ${where}`)

const deleteRows = ({ table, where }: { readonly table: SQLiteTable; readonly where: SQL }): string =>
  statement(sql`delete from ${table} where ${where}`)

const both = ({ first, second }: { readonly first: SQL; readonly second: SQL }): SQL => sql`${first} and ${second}`

const read = ({
  environment,
  statements,
}: {
  readonly environment: D1Environment
  readonly statements: readonly string[]
}): Promise<unknown[][]> => executeD1({ environment, statements })

const idsOf = (rows: readonly Readonly<Record<string, unknown>>[]): string[] => rows.map((row) => zod.string().parse(row[ID]))

const idSetOf = (rows: unknown): Set<string> => new Set(idsOf(idsSchema.parse(rows)))

const readProduction = async () => {
  const [courses, retired] = await read({
    environment: SOURCE,
    statements: [
      selectRows({ table: course, where: eq(course.status, COURSE_STATUS.PUBLISHED) }),
      selectIds({ table: course, where: ne(course.status, COURSE_STATUS.PUBLISHED) }),
    ],
  })
  const courseRows = rowsSchema.parse(courses)
  const courseIds = idsOf(courseRows)

  const [chapters, lessons] = await read({
    environment: SOURCE,
    statements: [
      selectRows({ table: chapter, where: inArray(chapter.courseId, courseIds) }),
      selectRows({ table: lesson, where: inArray(lesson.courseId, courseIds) }),
    ],
  })
  const lessonRows = rowsSchema.parse(lessons)

  const ofLessons = inArray(lessonAttachment.lessonId, idsOf(lessonRows))
  const isLink = eq(lessonAttachment.kind, LESSON_ATTACHMENT_KIND.LINK)
  const isFile = eq(lessonAttachment.kind, LESSON_ATTACHMENT_KIND.FILE)
  const [links, files] = await read({
    environment: SOURCE,
    statements: [
      selectRows({ table: lessonAttachment, where: both({ first: ofLessons, second: isLink }) }),
      selectIds({ table: lessonAttachment, where: both({ first: ofLessons, second: isFile }) }),
    ],
  })

  return {
    chapters: rowsSchema.parse(chapters),
    courses: courseRows,
    files: idsSchema.parse(files).length,
    lessons: lessonRows,
    links: rowsSchema.parse(links),
    retired: idsOf(idsSchema.parse(retired)),
  }
}

type Catalogue = Awaited<ReturnType<typeof readProduction>>

const readPreview = async (catalogue: Catalogue) => {
  const courseIds = idsOf(catalogue.courses)
  const slugs = catalogue.courses.map((row) => zod.string().parse(row[course.slug.name]))
  const known = [...courseIds, ...catalogue.retired]
  const previewLessons = sql`select ${sql.identifier(ID)} from ${lesson} where ${inArray(lesson.courseId, courseIds)}`
  const linksOfLessons = both({
    first: inArray(lessonAttachment.lessonId, sql`(${previewLessons})`),
    second: eq(lessonAttachment.kind, LESSON_ATTACHMENT_KIND.LINK),
  })
  const sameSlug = sql`select ${sql.identifier(ID)}, ${sql.identifier(course.slug.name)} from ${course} where ${inArray(course.slug, slugs)}`
  const [slugged, courses, chapters, lessons, links] = await read({
    environment: TARGET,
    statements: [
      statement(sameSlug),
      selectIds({ table: course, where: inArray(course.id, known) }),
      selectIds({ table: chapter, where: inArray(chapter.courseId, courseIds) }),
      statement(previewLessons),
      selectIds({ table: lessonAttachment, where: linksOfLessons }),
    ],
  })

  return {
    chapters: idSetOf(chapters),
    conflicts: slugsSchema.parse(slugged).filter(({ id }) => !courseIds.includes(id)),
    courses: idSetOf(courses),
    lessons: idSetOf(lessons),
    links: idSetOf(links),
  }
}

type Preview = Awaited<ReturnType<typeof readPreview>>

const listOf = (parts: SQLChunk[]): SQL => sql.join(parts, sql`, `)

interface Upsert {
  readonly omit?: readonly string[]
  readonly row: Row
  readonly table: SQLiteTable
}

const upsert = ({ omit = [], row, table }: Upsert): string => {
  const columns = Object.values(getTableColumns(table))
    .map(({ name }) => name)
    .filter((name) => !omit.includes(name))
  const names = listOf(columns.map((name) => sql.identifier(name)))
  const values = listOf(columns.map((name) => sql`${cellSchema.parse(row[name])}`))
  const updates = columns.filter((name) => name !== ID).map((name) => sql`${sql.identifier(name)} = excluded.${sql.identifier(name)}`)

  return statement(
    sql`insert into ${table} (${names}) values (${values}) on conflict (${sql.identifier(ID)}) do update set ${listOf(updates)}`,
  )
}

interface Change {
  readonly created: number
  readonly removed: number
  readonly updated: number
}

const changeOf = ({
  existing,
  removed,
  rows,
}: {
  readonly existing: ReadonlySet<string>
  readonly removed: number
  readonly rows: readonly Row[]
}): Change => {
  const updated = idsOf(rows).filter((id) => existing.has(id)).length

  return { created: rows.length - updated, removed, updated }
}

const missingFrom = ({ existing, rows }: { readonly existing: ReadonlySet<string>; readonly rows: readonly Row[] }): string[] => {
  const kept = new Set(idsOf(rows))

  return [...existing].filter((id) => !kept.has(id))
}

const planSync = ({ catalogue, preview }: { readonly catalogue: Catalogue; readonly preview: Preview }) => {
  const published = new Set(idsOf(catalogue.courses))
  const retired = [...preview.courses].filter((id) => !published.has(id))
  const links = missingFrom({ existing: preview.links, rows: catalogue.links })
  const lessons = missingFrom({ existing: preview.lessons, rows: catalogue.lessons })
  const chapters = missingFrom({ existing: preview.chapters, rows: catalogue.chapters })
  const fileColumns = [course.cover.name]
  const videoColumns = [lesson.videoId.name]

  const statements = [
    deleteRows({ table: course, where: inArray(course.id, retired) }),
    deleteRows({ table: lessonAttachment, where: inArray(lessonAttachment.id, links) }),
    deleteRows({ table: lesson, where: inArray(lesson.id, lessons) }),
    deleteRows({ table: chapter, where: inArray(chapter.id, chapters) }),
    ...catalogue.courses.map((row) => upsert({ omit: fileColumns, row, table: course })),
    ...catalogue.chapters.map((row) => upsert({ row, table: chapter })),
    ...catalogue.lessons.map((row) => upsert({ omit: videoColumns, row, table: lesson })),
    ...catalogue.links.map((row) => upsert({ row, table: lessonAttachment })),
  ]

  const changes = {
    chapter: changeOf({ existing: preview.chapters, removed: chapters.length, rows: catalogue.chapters }),
    course: changeOf({ existing: preview.courses, removed: retired.length, rows: catalogue.courses }),
    lesson: changeOf({ existing: preview.lessons, removed: lessons.length, rows: catalogue.lessons }),
    lesson_attachment: changeOf({ existing: preview.links, removed: links.length, rows: catalogue.links }),
  }

  return { changes, statements }
}

const write = async (statements: readonly string[]): Promise<void> => {
  await executeD1({ environment: TARGET, statements })
}

const countPreview = async (catalogue: Catalogue): Promise<number[]> => {
  const courseIds = idsOf(catalogue.courses)
  const linkIds = idsOf(catalogue.links)
  const results = await read({
    environment: TARGET,
    statements: [
      countRows({ table: course, where: inArray(course.id, courseIds) }),
      countRows({ table: chapter, where: inArray(chapter.courseId, courseIds) }),
      countRows({ table: lesson, where: inArray(lesson.courseId, courseIds) }),
      countRows({ table: lessonAttachment, where: inArray(lessonAttachment.id, linkIds) }),
    ],
  })

  return results.map((rows) => {
    const [{ count }] = countSchema.parse(rows)

    return count
  })
}

const summary = ({ change: { created, removed, updated }, table }: { readonly change: Change; readonly table: string }): string =>
  `${table}: ${String(created)} created, ${String(updated)} updated, ${String(removed)} removed\n`

const syncCourses = async (): Promise<void> => {
  process.stdout.write(`Reading the published courses of the ${SOURCE} database\n`)
  const catalogue = await readProduction()

  process.stdout.write(`Comparing them with the ${TARGET} database\n`)
  const preview = await readPreview(catalogue)

  const [conflict] = preview.conflicts
  if (conflict) {
    throw new Error(
      `The ${TARGET} course ${conflict.slug} (${conflict.id}) has the slug of a ${SOURCE} course with another id. Delete it in the ${TARGET} admin, then run this again.`,
    )
  }

  const { changes, statements } = planSync({ catalogue, preview })
  await write(statements)

  for (const [table, change] of Object.entries(changes)) {
    process.stdout.write(summary({ change, table }))
  }

  if (catalogue.files > 0) {
    process.stdout.write(`${String(catalogue.files)} file attachments left out: their files are in the ${SOURCE} bucket\n`)
  }

  process.stdout.write(
    `Lessons keep the videos of the ${TARGET} database; new ones start without one: the recordings are in the ${SOURCE} bucket\n`,
  )

  const tables = [catalogue.courses, catalogue.chapters, catalogue.lessons, catalogue.links]
  const expected = tables.map((rows) => rows.length)

  const found = await countPreview(catalogue)
  if (found.some((count, index) => count !== expected[index])) {
    throw new Error(`The ${TARGET} database holds ${found.join(", ")} of these rows instead of ${expected.join(", ")}. Run this again.`)
  }

  process.stdout.write(`The ${TARGET} database holds the ${String(catalogue.courses.length)} published ${SOURCE} courses\n`)
}

await syncCourses()
