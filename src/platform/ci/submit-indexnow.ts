import { existsSync, readFileSync, writeFileSync } from "node:fs"
import process from "node:process"

import { runProgramAsync, scriptArguments } from "~/src/platform/executables"

import { changedPages, readSitemapPages, sitemapPagesSchema, submitToIndexNow } from "~/src/integrations/indexnow/indexnow"

import { DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"

const COMMAND = { RECORD: "record", SUBMIT: "submit" } as const

const USAGE = `Usage: bun src/platform/ci/submit-indexnow.ts ${COMMAND.RECORD}|${COMMAND.SUBMIT} <file of the sitemap before the deploy>`

const host = DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]
const origin = `https://${host}`

export const submitChangedPages = async (): Promise<void> => {
  const [command, file = ""] = scriptArguments()

  if (file.length === 0) {
    throw new Error(USAGE)
  }

  if (command === COMMAND.RECORD) {
    const pages = await readSitemapPages(origin)
    writeFileSync(file, JSON.stringify(pages))
    process.stdout.write(`Recorded ${String(Object.keys(pages).length)} pages of ${origin}'s sitemap in ${file}.\n`)
  } else if (command === COMMAND.SUBMIT) {
    const before = existsSync(file) ? sitemapPagesSchema.parse(JSON.parse(readFileSync(file, "utf8"))) : {}
    const urls = changedPages({ after: await readSitemapPages(origin), before })
    const report = urls.length > 0 ? await submitToIndexNow({ host, urls }) : `No page of ${origin} changed.`
    process.stdout.write(`${report}\n`)
  } else {
    throw new Error(USAGE)
  }
}

await runProgramAsync({ main: submitChangedPages, meta: import.meta })
