import { relations, sql } from "drizzle-orm"
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"

import type { LocalizedText } from "~/src/modules/_core/types/localized-text"
import { course } from "~/src/modules/course/course.schema"

export const chapter = sqliteTable(
  "chapter",
  {
    courseId: text("course_id")
      .notNull()
      .references(() => course.id, { onDelete: "cascade" }),
    id: text("id").primaryKey(),
    position: integer("position").notNull().default(0),
    summary: text("summary", { mode: "json" })
      .$type<LocalizedText["localizedText"]>()
      .notNull()
      .default(sql`'{}'`),
    title: text("title", { mode: "json" }).$type<LocalizedText["localizedText"]>().notNull(),
    ...timestamps(),
  },
  (table) => [index("chapter_course_position_idx").on(table.courseId, table.position)],
)

export const chapterRelations = relations(chapter, ({ one }) => ({
  course: one(course, { fields: [chapter.courseId], references: [course.id] }),
}))

export const chaptersOfCourse = relations(course, ({ many }) => ({ chapters: many(chapter) }))
