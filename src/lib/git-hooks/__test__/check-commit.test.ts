import { readFileSync } from "node:fs"
import { join } from "node:path"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { attributionProblems, checkCommit, issueLinkProblems } from "~/src/lib/git-hooks/check-commit"
import { subjectProblems } from "~/src/lib/git-hooks/commit-rules"
import { systemExecutable } from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const UNLINKED_SUBJECT = "🐛 fix(auth): keep the locale in verification links"
const SUBJECT = `${UNLINKED_SUBJECT} (#1043)`
const BODY = "The verification link now carries the locale the user signed up in."
const FOOTER = "Refs #1043"
const BRANCH = "fix/1043-verification-locale"
const DETACHED = ""
const CLAUDE_TRAILER = "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
const GENERATED_LINE = "🤖 Generated with [Claude Code](https://claude.com/claude-code)"
const SCISSORS = "# ------------------------ >8 ------------------------"
const COMMIT_AGAIN = "Then commit again. See https://saasyland.com/docs/conventions/git-workflow#issue-links"

const message = (...lines: readonly string[]): string => [SUBJECT, "", ...lines, ""].join("\n")

const attributed = (...lines: readonly string[]): string =>
  `The commit message credits an AI tool, and commits carry no AI attribution:\n   ${lines.join("\n   ")}\n   Remove these lines and commit again. See https://saasyland.com/docs/conventions/git-workflow#no-ai-attribution`

const titleProblem = (title: string): string =>
  `The commit title does not end with the number of its issue. Write it as:\n   ${title}\n   ${COMMIT_AGAIN}`

const footerProblem = (footer: string): string =>
  `The commit message has no footer for the issue of its title. End it with a blank line and the line:\n   ${footer}\n   ${COMMIT_AGAIN}`

const branchProblem = ({ branch, command }: { readonly branch: string; readonly command: string }): string =>
  `The branch ${branch} is not named <type>/<issue>-<short-name> with the issue of the commit title. Correct it with:\n   ${command}\n   ${COMMIT_AGAIN}`

describe(attributionProblems, () => {
  it("accepts a conventional message with a body", () => {
    expect(attributionProblems(message(BODY))).toStrictEqual([])
  })

  it("names the line of a Co-Authored-By trailer for Claude", () => {
    expect(attributionProblems(message(BODY, "", CLAUDE_TRAILER))).toStrictEqual([attributed(`line 5: ${CLAUDE_TRAILER}`)])
  })

  it("names a trailer for another AI tool, in any casing and under any -by key", () => {
    const trailers = [
      "Co-authored-by: Copilot <175728472+Copilot@users.noreply.github.com>",
      "co-authored-by: Cursor Agent <cursoragent@cursor.com>",
      "Assisted-by: OpenAI Codex",
      "Signed-off-by: Gemini <gemini@example.com>",
    ]

    expect(attributionProblems(message(...trailers))).toStrictEqual([
      attributed(...trailers.map((trailer, index) => `line ${index + 3}: ${trailer}`)),
    ])
  })

  it("names a Generated with line", () => {
    expect(attributionProblems(message(BODY, "", GENERATED_LINE, "Generated with Cursor"))).toStrictEqual([
      attributed(`line 5: ${GENERATED_LINE}`, "line 6: Generated with Cursor"),
    ])
  })

  it("accepts a person as a co-author and a body that mentions a tool in passing", () => {
    expect(
      attributionProblems(message("Claude Code users reported the broken link.", "", "Co-authored-by: Jane Doe <jane@example.com>")),
    ).toStrictEqual([])
  })

  it("ignores the lines Git strips: comments and the diff below the scissors line", () => {
    expect(attributionProblems(message(BODY, `# ${CLAUDE_TRAILER}`, SCISSORS, CLAUDE_TRAILER, GENERATED_LINE))).toStrictEqual([])
  })
})

describe(issueLinkProblems, () => {
  it("accepts a title, a footer and a branch that name the same issue, in this repository or another", () => {
    expect(issueLinkProblems({ branch: BRANCH, message: message(BODY, "", FOOTER) })).toStrictEqual([])
    expect(
      issueLinkProblems({
        branch: "feat/129-locale-option",
        message: "feat: add a locale (saasyland/cli#129)\n\nRefs saasyland/cli#129\n",
      }),
    ).toStrictEqual([])
  })

  it("accepts a footer for another issue beside the one of the title", () => {
    expect(issueLinkProblems({ branch: BRANCH, message: message(BODY, "", "Refs #1000", FOOTER) })).toStrictEqual([])
  })

  it.each([
    ["its footer names", { body: `${BODY}\n\n${FOOTER}`, branch: DETACHED }],
    ["its branch names", { body: BODY, branch: BRANCH }],
  ])("shows a title without its issue again, with the issue that %s", (_source, { body, branch }) => {
    expect(issueLinkProblems({ branch, message: `${UNLINKED_SUBJECT}\n\n${body}\n` })).toContain(titleProblem(SUBJECT))
  })

  it("takes the issue of a title without one from the footer that agrees with the branch", () => {
    expect(issueLinkProblems({ branch: BRANCH, message: `${UNLINKED_SUBJECT}\n\nRefs #1000\n${FOOTER}\n` })).toStrictEqual([
      titleProblem(SUBJECT),
    ])
  })

  it("leaves a message without a title to Git, which records none", () => {
    expect(issueLinkProblems({ branch: BRANCH, message: "\n# Please enter the commit message for your changes.\n" })).toStrictEqual([])
  })

  it("shows a placeholder when nothing names the issue", () => {
    expect(issueLinkProblems({ branch: DETACHED, message: `${UNLINKED_SUBJECT}\n` })).toStrictEqual([
      titleProblem(`${UNLINKED_SUBJECT} (#<issue>)`),
      footerProblem("Refs #<issue>"),
    ])
  })

  it.each([
    ["has no footer", message(BODY)],
    ["has a footer for another issue", message(BODY, "", "Refs #1044")],
    ["has the number in the footer of another repository", message(BODY, "", "Refs saasyland/cli#1043")],
    ["has no blank line before its footer, which Git then reads as a part of the title", `${SUBJECT}\n${FOOTER}\n`],
    ["has its footer in a comment or below the scissors line, which Git strips", message(BODY, `# ${FOOTER}`, SCISSORS, FOOTER)],
  ])("names the footer to add to a message that %s", (_case, source) => {
    expect(issueLinkProblems({ branch: BRANCH, message: source })).toStrictEqual([footerProblem(FOOTER)])
  })

  it.each([
    ["has no issue", "fix/verification-locale", "git branch -m fix/verification-locale fix/1043-verification-locale"],
    ["has an unknown type", "wip/1043-verification-locale", "git branch -m wip/1043-verification-locale fix/1043-verification-locale"],
    ["has another issue", "fix/1044-verification-locale", "git branch -m fix/1044-verification-locale fix/1043-verification-locale"],
    ["is main", "main", "git switch -c fix/1043-<short-name>"],
  ])("shows the command that corrects a branch that %s", (_case, branch, command) => {
    expect(issueLinkProblems({ branch, message: message(BODY, "", FOOTER) })).toStrictEqual([branchProblem({ branch, command })])
  })

  it("leaves the branch to CI in a detached checkout, which has none", () => {
    expect(issueLinkProblems({ branch: DETACHED, message: message(BODY, "", FOOTER) })).toStrictEqual([])
  })
})

const onBranch = (branch: string): void => {
  const git = createScriptedExecutable({
    answers: [{ args: ["branch", "--show-current"], stdout: `${branch}\n` }],
    name: PROGRAMS.SYSTEM.GIT,
  })

  vi.mocked(systemExecutable).mockReturnValue(git.path)
}

describe(checkCommit, () => {
  const MESSAGE_FILE = "COMMIT_EDITMSG"
  const COMMENTS = "# Please enter the commit message for your changes.\n# On branch main\n"
  const PLAIN_SUBJECT = "fix(auth): keep the locale in verification links (#1043)"

  const checked = (source: string): string => {
    const file = join(createContentDirectory({ [MESSAGE_FILE]: source }), MESSAGE_FILE)
    withScriptArguments([file])

    checkCommit()

    return readFileSync(file, "utf8")
  }

  beforeEach(() => {
    onBranch(BRANCH)
  })

  it("runs as the commit-msg hook on the message Git is about to record", () => {
    expect(readFileSync(".vite-hooks/commit-msg", "utf8")).toBe('bun src/lib/git-hooks/check-commit.ts "$1"\n')
  })

  it("blocks the commit with every problem of its title, its message and its branch, and leaves the message as it was", () => {
    const output = captureProgramOutput()
    const branch = "fix/verification-locale"
    const title = "keep the locale (#1043)"
    const source = [title, "", BODY, "", CLAUDE_TRAILER, GENERATED_LINE, ""].join("\n")
    onBranch(branch)

    expect(checked(source)).toBe(source)
    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: PROGRAMS.SYSTEM.GIT })
    expect(output.stderr()).toBe(
      [
        ...subjectProblems(title),
        attributed(`line 5: ${CLAUDE_TRAILER}`, `line 6: ${GENERATED_LINE}`),
        footerProblem(FOOTER),
        branchProblem({ branch, command: "git branch -m fix/verification-locale fix/1043-verification-locale" }),
      ]
        .map((problem) => `\n❌  ${problem}\n\n`)
        .join(""),
    )
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("puts the emoji of its type before the title, also when the message was typed in an editor", () => {
    const output = captureProgramOutput()

    expect(checked(`\n${PLAIN_SUBJECT}\n\n${BODY}\n\n${FOOTER}\n${COMMENTS}`)).toBe(
      `\n🐛 ${PLAIN_SUBJECT}\n\n${BODY}\n\n${FOOTER}\n${COMMENTS}`,
    )
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it.each([
    ["its title already has an emoji", message(BODY, "", FOOTER)],
    ["it holds only comments", COMMENTS],
  ])("leaves a message alone when %s", (_case, source) => {
    const output = captureProgramOutput()

    expect(checked(source)).toBe(source)
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })
})
