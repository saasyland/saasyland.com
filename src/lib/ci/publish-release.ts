import { execFileSync } from "node:child_process"
import process from "node:process"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { readChangelog, readMerges, releaseNotes } from "~/src/lib/build/changelog"
import { runCommand, runProgramAsync, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

const RELEASE_NOTES: readonly ((source: { readonly root: string; readonly tag: string }) => Promise<string>)[] = [
  async ({ root, tag }) => {
    const merges = readMerges({ cwd: root, upcomingRelease: tag })

    return releaseNotes({ changelog: await readChangelog({ cwd: root, locale: I18N.DEFAULT_LOCALE, merges }), tag })
  },
]

const NOTES_SEPARATOR = "\n\n"

export const publishRelease = async (root = process.cwd()): Promise<void> => {
  const [commit, tag] = ciZodSchemas.publishReleaseArguments.parse(scriptArguments())
  const gh = systemExecutable({ name: PROGRAMS.SYSTEM.GH })

  if (runCommand({ args: ["release", "view", tag], capture: true, command: gh, cwd: root }).status === PROGRAMS.EXIT_CODE.SUCCESS) {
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
