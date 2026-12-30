import { existsSync, writeFileSync } from "node:fs"
import process from "node:process"

import { changedPages, readSitemapPages, submitToIndexNow } from "~/src/integrations/indexnow/indexnow"
import { INDEXNOW } from "~/src/integrations/indexnow/indexnow.constants"
import type { Indexnow } from "~/src/integrations/indexnow/indexnow.types"

import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { jsonFileText } from "~/src/lib/encoding/json-file"
import { runProgramAsync, scriptArguments } from "~/src/lib/programs/executables"
import { readJson } from "~/src/lib/programs/read-json"

import { APP_DOMAIN } from "~/src/presentation/branding"

const host = APP_DOMAIN
const origin = `https://${host}`

const recordedPages = (file: string): Indexnow["sitemapPages"] =>
  existsSync(file) ? readJson({ path: file, schema: ciZodSchemas.pages }) : {}

export const submitChangedPages = async (): Promise<void> => {
  const [command, file] = ciZodSchemas.submitIndexNowArguments.parse(scriptArguments())
  const pages = await readSitemapPages(origin)

  if (command === INDEXNOW.COMMAND.RECORD) {
    writeFileSync(file, jsonFileText(pages))
    process.stdout.write(`Recorded ${Object.keys(pages).length} pages of ${origin}'s sitemap in ${file}.\n`)

    return
  }

  const urls = changedPages({ after: pages, before: recordedPages(file) })
  await submitToIndexNow({ host, urls })
  process.stdout.write(`Submitted ${urls.length} changed pages of ${host} to IndexNow.\n`)
}

await runProgramAsync({ main: submitChangedPages, meta: import.meta })
