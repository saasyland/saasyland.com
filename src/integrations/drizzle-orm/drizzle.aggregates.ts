import { type SQL, sql } from "drizzle-orm"

export const countWhere = (condition: SQL | undefined): SQL<number> =>
  sql<number>`coalesce(sum(case when ${condition} then 1 else 0 end), 0)`
