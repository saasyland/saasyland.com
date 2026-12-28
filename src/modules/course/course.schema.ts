import { sql } from "drizzle-orm"
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"

import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"
import { COURSE } from "~/src/modules/course/course.constants"

export const course = sqliteTable(
  "course",
  {
    cover: text("cover"),
    icon: text("icon", { enum: COURSE.ICONS }).notNull().default(COURSE.ICON.BOOK_OPEN),
    id: text("id").primaryKey(),
    kind: text("kind", { enum: COURSE.KINDS }).notNull().default(COURSE.KIND.COURSE),
    level: text("level", { enum: COURSE.LEVELS }).notNull().default(COURSE.LEVEL.BEGINNER),
    outcomes: text("outcomes", { mode: "json" })
      .$type<LocalizedText["localizedList"]>()
      .notNull()
      .default(sql`'{}'`),
    position: integer("position").notNull().default(0),
    prerequisites: text("prerequisites", { mode: "json" })
      .$type<LocalizedText["localizedList"]>()
      .notNull()
      .default(sql`'{}'`),
    slug: text("slug", { length: ZOD_FIELDS.SLUG_MAX_LENGTH }).notNull().unique(),
    status: text("status", { enum: COURSE.STATUSES }).notNull().default(COURSE.STATUS.DRAFT),
    summary: text("summary", { mode: "json" }).$type<LocalizedText["localizedText"]>().notNull(),
    title: text("title", { mode: "json" }).$type<LocalizedText["localizedText"]>().notNull(),
    ...timestamps(),
  },
  (table) => [index("course_status_position_idx").on(table.status, table.position)],
)
