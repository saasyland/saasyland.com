import { $ } from "bun"
import process from "node:process"
import * as zod from "zod"

import { scriptArguments } from "~/src/platform/executables"

import { RELEASE_TAG } from "~/src/integrations/github/github.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { readChangelog, releaseNotes } from "~/src/lib/changelog"

const RELEASE_NOTES: readonly ((tag: string) => Promise<string>)[] = [
  async (tag) =>
    releaseNotes({ changelog: await readChangelog({ cwd: process.cwd(), locale: I18N.DEFAULT_LOCALE, upcomingRelease: tag }), tag }),
]

const NOTES_SEPARATOR = "\n\n"

const argumentsSchema = zod.tuple([zod.string().min(1), zod.string().regex(RELEASE_TAG)])

const [commit, tag] = argumentsSchema.parse(scriptArguments())
const existing = await $`gh release view ${tag}`.nothrow().quiet()

if (existing.exitCode === 0) {
  process.stdout.write(`${tag} is already released.\n`)
} else {
  const notes = await Promise.all(RELEASE_NOTES.map((notesOf) => notesOf(tag)))

  await $`gh release create ${tag} --target ${commit} --notes-file - < ${new Response(notes.join(NOTES_SEPARATOR))}`
}
