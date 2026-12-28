import process from "node:process"

import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { syncCourses } from "~/src/modules/course/course.sync"

const { changes, files } = await syncCourses({
  source: d1Database(ENVIRONMENT.NAME.PRODUCTION),
  target: d1Database(ENVIRONMENT.NAME.PREVIEW),
})

for (const [table, { copied, removed }] of Object.entries(changes)) {
  process.stdout.write(`${table}: ${copied} copied to ${ENVIRONMENT.NAME.PREVIEW}, ${removed} removed there\n`)
}

process.stdout.write(
  `Left out: covers, videos and ${files} file attachments, whose files are in the ${ENVIRONMENT.NAME.PRODUCTION} bucket. Lessons keep the videos of ${ENVIRONMENT.NAME.PREVIEW}.\n`,
)
