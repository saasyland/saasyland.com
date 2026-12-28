import { index, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"

import { CATEGORY } from "~/src/modules/category/category.constants"

export const category = sqliteTable(
  "category",
  {
    description: text("description").notNull().default(""),
    icon: text("icon", { enum: CATEGORY.ICONS }).notNull().default(CATEGORY.ICON.FOLDER_OPEN),
    id: text("id").primaryKey(),
    kind: text("kind", { enum: CATEGORY.KINDS }).notNull().default(CATEGORY.KIND.CATEGORY),
    name: text("name", { length: CATEGORY.NAME_MAX_LENGTH }).notNull(),
    visibility: text("visibility", { enum: CATEGORY.VISIBILITIES }).notNull().default(CATEGORY.VISIBILITY.PUBLIC),
    ...timestamps(),
  },
  (table) => [index("category_createdAt_idx").on(table.createdAt)],
)
