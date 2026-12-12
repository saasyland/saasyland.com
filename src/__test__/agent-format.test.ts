import { join } from "node:path"
import process from "node:process"
import { describe, expect, it, vi } from "vite-plus/test"

import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

import { REPORT_EXIT_CODE, type Run, formatEditedFile } from "~/scripts/agent-format"

const SUCCESS = 0
const FAILURE = 1
const LINT_OUTPUT = "src/a.ts:1:10: error eslint(no-unused-vars): Identifier 'join' is imported but never used."

const repository = (): string =>
  createContentDirectory({ "README.md": "# Read me\n", "src/a.ts": "export const a = 1\n", "vite.config.ts": "export default {}\n" })

const fakeRun = ({ ignored = false, lint = SUCCESS, root }: { ignored?: boolean; lint?: number; root: string }) =>
  vi.fn<Run>((command, args) => {
    if (command === "git" && args[0] === "rev-parse") {
      return { status: root === "" ? FAILURE : SUCCESS, stdout: `${root}\n` }
    }

    if (command === "git") {
      return { status: ignored ? SUCCESS : FAILURE, stdout: "" }
    }

    return { status: args.includes("lint") ? lint : SUCCESS, stdout: args.includes("lint") ? LINT_OUTPUT : "" }
  })

const edit = (root: string, path: string) => ({ tool_input: { file_path: join(root, path) }, tool_name: "Edit" })

describe("formatEditedFile", () => {
  it("formats and lints an edited TypeScript file from its repository root", () => {
    const root = repository()
    const run = fakeRun({ root })

    expect(formatEditedFile(edit(root, "src/a.ts"), run)).toStrictEqual({ code: SUCCESS, report: "" })
    expect(run).toHaveBeenCalledWith(process.execPath, ["x", "vp", "fmt", "src/a.ts"], root)
    expect(run).toHaveBeenCalledWith(process.execPath, ["x", "vp", "lint", "--fix", "src/a.ts"], root)
  })

  it("formats a file that the linter does not read without linting it", () => {
    const root = repository()
    const run = fakeRun({ root })

    expect(formatEditedFile(edit(root, "README.md"), run)).toStrictEqual({ code: SUCCESS, report: "" })
    expect(run).toHaveBeenCalledWith(process.execPath, ["x", "vp", "fmt", "README.md"], root)
    expect(run).not.toHaveBeenCalledWith(process.execPath, expect.arrayContaining(["lint"]), root)
  })

  it("shows the agent the lint errors the fixer leaves", () => {
    const root = repository()

    expect(formatEditedFile(edit(root, "src/a.ts"), fakeRun({ lint: FAILURE, root }))).toStrictEqual({
      code: REPORT_EXIT_CODE,
      report: `src/a.ts still has lint errors:\n${LINT_OUTPUT}`,
    })
  })

  it("leaves alone a file that git ignores", () => {
    const root = repository()
    const run = fakeRun({ ignored: true, root })

    expect(formatEditedFile(edit(root, "src/a.ts"), run)).toStrictEqual({ code: SUCCESS, report: "" })
    expect(run).not.toHaveBeenCalledWith(process.execPath, expect.anything(), root)
  })

  it("leaves alone a file outside a repository, or in a repository without a Vite+ config", () => {
    const outside = createContentDirectory({ "notes.md": "# Notes\n" })
    const run = fakeRun({ root: "" })

    expect(formatEditedFile(edit(outside, "notes.md"), run)).toStrictEqual({ code: SUCCESS, report: "" })
    expect(formatEditedFile(edit(outside, "notes.md"), fakeRun({ root: outside }))).toStrictEqual({ code: SUCCESS, report: "" })
    expect(run).not.toHaveBeenCalledWith(process.execPath, expect.anything(), expect.anything())
  })

  it("ignores a tool call without an existing file", () => {
    const run = fakeRun({ root: "" })

    expect(formatEditedFile({ tool_input: { command: "ls" }, tool_name: "Bash" }, run)).toStrictEqual({ code: SUCCESS, report: "" })
    expect(formatEditedFile(edit("/nowhere", "deleted.ts"), run)).toStrictEqual({ code: SUCCESS, report: "" })
    expect(run).not.toHaveBeenCalled()
  })
})
