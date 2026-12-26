import { existsSync, readFileSync, writeFileSync } from "node:fs"
import process from "node:process"
import * as zod from "zod"

import { type SitemapPages, changedPages, readSitemapPages, submitToIndexNow } from "~/src/integrations/indexnow/indexnow"

import { DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { runProgramAsync, scriptArguments } from "~/src/lib/programs/executables"

const COMMAND = { RECORD: "record", SUBMIT: "submit" } as const

const argumentsSchema = zod.tuple([zod.enum(COMMAND), zod.string().nonempty()])
const pagesSchema = zod.record(zod.string(), zod.string())

const host = DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]
const origin = `https://${host}`

const recordedPages = (file: string): SitemapPages => (existsSync(file) ? pagesSchema.parse(JSON.parse(readFileSync(file, "utf8"))) : {})

export const submitChangedPages = async (): Promise<void> => {
  const [command, file] = argumentsSchema.parse(scriptArguments())
  const pages = await readSitemapPages(origin)

  if (command === COMMAND.RECORD) {
    writeFileSync(file, JSON.stringify(pages))
    process.stdout.write(`Recorded ${Object.keys(pages).length} pages of ${origin}'s sitemap in ${file}.\n`)

    return
  }

  const urls = changedPages({ after: pages, before: recordedPages(file) })
  await submitToIndexNow({ host, urls })
  process.stdout.write(`Submitted ${urls.length} changed pages of ${host} to IndexNow.\n`)
}

await runProgramAsync({ main: submitChangedPages, meta: import.meta })
