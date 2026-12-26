import { execFileSync } from "node:child_process"
import process from "node:process"
import * as zod from "zod"

import { RELEASE_TAG } from "~/src/integrations/github/github.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { readChangelog, releaseNotes } from "~/src/lib/build/changelog"
import {
  SUCCESS_EXIT_CODE,
  SYSTEM_EXECUTABLE,
  runCommand,
  runProgramAsync,
  scriptArguments,
  systemExecutable,
} from "~/src/lib/programs/executables"

interface ReleaseNotesSource {
  readonly root: string
  readonly tag: string
}

const RELEASE_NOTES: readonly ((source: ReleaseNotesSource) => Promise<string>)[] = [
  async ({ root, tag }) =>
    releaseNotes({ changelog: await readChangelog({ cwd: root, locale: I18N.DEFAULT_LOCALE, upcomingRelease: tag }), tag }),
]

const NOTES_SEPARATOR = "\n\n"

const argumentsSchema = zod.tuple([zod.string().min(1), zod.string().regex(RELEASE_TAG)])

export const publishRelease = async (root = process.cwd()): Promise<void> => {
  const [commit, tag] = argumentsSchema.parse(scriptArguments())
  const gh = systemExecutable({ name: SYSTEM_EXECUTABLE.GH })

  if (runCommand({ args: ["release", "view", tag], capture: true, command: gh, cwd: root }).status === SUCCESS_EXIT_CODE) {
    process.stdout.write(`${tag} is already released.\n`)

    return
  }

  const notes = await Promise.all(RELEASE_NOTES.map((notesOf) => notesOf({ root, tag })))

  execFileSync(gh, ["release", "create", tag, "--target", commit, "--notes-file", "-"], {
    cwd: root,
    input: notes.join(NOTES_SEPARATOR),
    stdio: ["pipe", "inherit", "inherit"],
  })
}

await runProgramAsync({ main: publishRelease, meta: import.meta })
