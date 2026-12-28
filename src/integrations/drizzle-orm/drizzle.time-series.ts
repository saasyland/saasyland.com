import { type SQL, sql } from "drizzle-orm"
import type { SQLiteColumn } from "drizzle-orm/sqlite-core"

import { TIME } from "~/src/modules/_core/constants/time"
import type { TimeSeries } from "~/src/modules/_core/types/time-series"

export const bucketOf = ({ bucket, column }: { readonly bucket: TimeSeries["bucket"]; readonly column: SQLiteColumn }): SQL<string> => {
  const start = `start of ${bucket}`

  return sql<string>`date(${column} / ${TIME.MILLISECONDS_PER_SECOND}, 'unixepoch', ${start})`
}
