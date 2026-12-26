import process from "node:process"

import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { syncCourses } from "~/src/modules/course/course.sync"

const { changes, files } = await syncCourses({ source: d1Database(ENVIRONMENT.PRODUCTION), target: d1Database(ENVIRONMENT.PREVIEW) })

for (const [table, { copied, removed }] of Object.entries(changes)) {
  process.stdout.write(`${table}: ${copied} copied to ${ENVIRONMENT.PREVIEW}, ${removed} removed there\n`)
}

process.stdout.write(
  `Left out: covers, videos and ${files} file attachments, whose files are in the ${ENVIRONMENT.PRODUCTION} bucket. Lessons keep the videos of ${ENVIRONMENT.PREVIEW}.\n`,
)
