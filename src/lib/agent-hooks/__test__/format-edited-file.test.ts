import { join } from "node:path"
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test"
import * as zod from "zod"

import { FEEDBACK_EXIT_CODE, editedProjectFiles, formatCommands, formatEditedFile } from "~/src/lib/agent-hooks/format-edited-file"
import { PACKAGE_EXECUTABLE, packageExecutable } from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"
import { type ScriptedExecutable, createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, packageExecutable: vi.fn<typeof actual.packageExecutable>(actual.packageExecutable) }
})

const ROOT = "/work/saasyland"
const CODE_FILE = "src/lib/forms/email-suggestion.ts"
const MARKDOWN_FILE = "README.md"
const UNMATCHED = "--no-error-on-unmatched-pattern"
const LINT_FAILURE = 1
const HOOK_INPUT = "hook-input.json"
const LINT_ERRORS = "src/lib/forms/email-suggestion.ts: 'clsx' is declared but never used."

const input = ({ cwd, path }: { readonly cwd: string; readonly path: string }): unknown => ({
  cwd,
  tool_input: { file_path: path },
  tool_name: "Edit",
})

interface HookRun {
  readonly root: string
  readonly vp: ScriptedExecutable
}

const runHook = ({ lintStatus, path }: { readonly lintStatus: number; readonly path: string }): HookRun => {
  const root = createContentDirectory({})
  const hookInput = createContentDirectory({ [HOOK_INPUT]: JSON.stringify(input({ cwd: root, path })) })
  const vp = createScriptedExecutable({
    answers: [{ args: ["fmt"] }, { args: ["lint"], status: lintStatus, stdout: LINT_ERRORS }],
    name: PACKAGE_EXECUTABLE.VP,
  })

  onTestFinished(() => {
    vi.unstubAllEnvs()
  })
  vi.stubEnv("CLAUDE_PROJECT_DIR", root)
  vi.mocked(packageExecutable).mockReturnValue(vp.path)
  withScriptArguments([join(hookInput, HOOK_INPUT)])
  formatEditedFile()

  return { root, vp }
}

describe("editedProjectFiles", () => {
  it("names an edited file relative to the project, from an absolute path or one relative to the session's directory", () => {
    expect(editedProjectFiles({ input: input({ cwd: ROOT, path: `${ROOT}/${CODE_FILE}` }), root: ROOT })).toStrictEqual([CODE_FILE])
    expect(editedProjectFiles({ input: input({ cwd: `${ROOT}/src`, path: "lib/forms/email-suggestion.ts" }), root: ROOT })).toStrictEqual([
      CODE_FILE,
    ])
  })

  it("names nothing for a file outside the project, including its parent folder", () => {
    expect(editedProjectFiles({ input: input({ cwd: ROOT, path: "/work/notes.md" }), root: ROOT })).toStrictEqual([])
    expect(editedProjectFiles({ input: input({ cwd: ROOT, path: "/work" }), root: ROOT })).toStrictEqual([])
  })

  it("refuses input that names no edited file", () => {
    expect(() => editedProjectFiles({ input: { cwd: ROOT, tool_input: {} }, root: ROOT })).toThrow(zod.ZodError)
  })
})

describe("formatCommands", () => {
  it("formats every edited file and lints the code files, without failing on a file the configuration ignores", () => {
    expect(formatCommands(CODE_FILE)).toStrictEqual([
      ["fmt", UNMATCHED, CODE_FILE],
      ["lint", "--fix", UNMATCHED, CODE_FILE],
    ])
    expect(formatCommands(MARKDOWN_FILE)).toStrictEqual([["fmt", UNMATCHED, MARKDOWN_FILE]])
  })
})

describe("formatEditedFile", () => {
  it("formats and lints an edited code file and hands the lint errors back to the agent with the feedback exit code", () => {
    const output = captureProgramOutput()
    const { root, vp } = runHook({ lintStatus: LINT_FAILURE, path: CODE_FILE })

    expect(vi.mocked(packageExecutable)).toHaveBeenCalledWith({ name: PACKAGE_EXECUTABLE.VP, root })
    expect(vp.calls()).toStrictEqual(formatCommands(CODE_FILE))
    expect(output.stderr()).toBe(`${LINT_ERRORS}\n`)
    expect(output.exitCode()).toBe(FEEDBACK_EXIT_CODE)
  })

  it("only formats an edited file that is not code, and stays silent when the formatter passes", () => {
    const output = captureProgramOutput()
    const { vp } = runHook({ lintStatus: LINT_FAILURE, path: MARKDOWN_FILE })

    expect(vp.calls()).toStrictEqual(formatCommands(MARKDOWN_FILE))
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("runs nothing for a file outside the project", () => {
    const output = captureProgramOutput()
    const { vp } = runHook({ lintStatus: LINT_FAILURE, path: "/elsewhere/notes.md" })

    expect(vp.calls()).toStrictEqual([])
    expect(output.exitCode()).toBeUndefined()
  })

  it("refuses to run without the hook input file or the project folder that Claude Code passes to its hooks", () => {
    onTestFinished(() => {
      vi.unstubAllEnvs()
    })
    withScriptArguments([])

    expect(() => {
      formatEditedFile()
    }).toThrow(zod.ZodError)

    withScriptArguments([HOOK_INPUT])
    vi.stubEnv("CLAUDE_PROJECT_DIR", "")

    expect(() => {
      formatEditedFile()
    }).toThrow(zod.ZodError)
  })
})
