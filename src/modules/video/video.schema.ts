import { sql } from "drizzle-orm"
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { VIDEO } from "~/src/modules/video/video.constants"

export const video = sqliteTable(
  "video",
  {
    captionLocales: text("caption_locales", { mode: "json" })
      .$type<I18n["locale"][]>()
      .notNull()
      .default(sql`'[]'`),
    durationMs: integer("duration_ms").notNull(),
    height: integer("height").notNull(),
    id: text("id").primaryKey(),
    placeholder: integer("placeholder", { mode: "boolean" }).notNull().default(false),
    sizeBytes: integer("size_bytes").notNull(),
    title: text("title", { length: VIDEO.TITLE_MAX_LENGTH }).notNull(),
    width: integer("width").notNull(),
    ...timestamps(),
  },
  (table) => [index("video_created_at_idx").on(table.createdAt)],
)
