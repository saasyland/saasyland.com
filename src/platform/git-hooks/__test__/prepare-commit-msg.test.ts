import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { FAILURE_EXIT_CODE } from "~/src/platform/executables"
import { prepareCommitMessage } from "~/src/platform/git-hooks/prepare-commit-msg"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { captureProgramOutput, withScriptArguments } from "~/src/platform/testing/lib/program-output"

const MESSAGE_FILE = "COMMIT_EDITMSG"
const SUBJECT = "fix(auth): keep the locale in verification links"
const COMMENTS = "# Please enter the commit message for your changes.\n# On branch main\n"
const ALLOWED_TYPES = "build, chore, ci, docs, feat, fix, perf, refactor, revert, style, test"

const messageFile = (source: string): string => join(createContentDirectory({ [MESSAGE_FILE]: source }), MESSAGE_FILE)

const prepared = ({ args = [], source }: { args?: readonly string[]; source: string }): string => {
  const file = messageFile(source)
  withScriptArguments([file, ...args])

  prepareCommitMessage()

  return readFileSync(file, "utf8")
}

describe("prepareCommitMessage", () => {
  it("puts the emoji of its type before a conventional subject and ends the message with a newline", () => {
    const output = captureProgramOutput()

    expect(prepared({ source: `\n${SUBJECT}  \n\nThe body.` })).toBe(`\n🐛 ${SUBJECT}\n\nThe body.\n`)
    expect(prepared({ args: ["message"], source: `${SUBJECT}\n${COMMENTS}` })).toBe(`🐛 ${SUBJECT}\n${COMMENTS}`)
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("leaves alone a subject that already has an emoji, one Git wrote, a message of comments only, and squash, merge and template messages", () => {
    const output = captureProgramOutput()
    const untouched = [`✨ ${SUBJECT}\n`, 'Revert "fix(auth): keep the locale"\n', COMMENTS]

    expect(untouched.map((source) => prepared({ source }))).toStrictEqual(untouched)
    expect(["squash", "merge", "template"].map((origin) => prepared({ args: [origin], source: `${SUBJECT}\n` }))).toStrictEqual(
      ["squash", "merge", "template"].map(() => `${SUBJECT}\n`),
    )
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("does nothing when Git gives no message file", () => {
    const output = captureProgramOutput()
    withScriptArguments([])

    prepareCommitMessage()

    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("blocks a subject that is not conventional or names an unknown type, and leaves the message as it was", () => {
    const output = captureProgramOutput()

    expect(prepared({ source: "keep the locale\n" })).toBe("keep the locale\n")
    expect(prepared({ source: "feature: keep the locale\n" })).toBe("feature: keep the locale\n")
    expect(output.stderr()).toBe(
      [
        `\n❌  Commit message does not follow conventional format.\n   Expected: <type>(<scope>): <description> (#<issue>)\n   Allowed types: ${ALLOWED_TYPES}\n\n`,
        `\n❌  Unknown commit type: "feature"\n   Allowed types: ${ALLOWED_TYPES}\n\n`,
      ].join(""),
    )
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
  })

  it("blocks the commit with the error when it cannot read the message file", () => {
    const output = captureProgramOutput()
    const missing = join(createContentDirectory({}), MESSAGE_FILE)
    withScriptArguments([missing])

    prepareCommitMessage()

    expect(output.stderr()).toBe(`\n❌  Failed to process commit message: Error: ENOENT: no such file or directory, open '${missing}'\n\n`)
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
  })
})
