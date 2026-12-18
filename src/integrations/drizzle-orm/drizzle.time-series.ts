import { type SQL, sql } from "drizzle-orm"
import type { SQLiteColumn } from "drizzle-orm/sqlite-core"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { BUCKET_SQL_FORMATS, type TimeBucket } from "~/src/modules/_core/constants/time-series"

export const bucketOf = ({ bucket, column }: { readonly bucket: TimeBucket; readonly column: SQLiteColumn }): SQL<string> =>
  sql<string>`strftime(${BUCKET_SQL_FORMATS[bucket]}, ${column} / ${MILLISECONDS_PER_SECOND}, 'unixepoch')`
