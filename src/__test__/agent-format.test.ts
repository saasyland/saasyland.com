import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { editedProjectFiles, formatCommands } from "~/scripts/agent-format"

const ROOT = "/work/saasyland"
const CODE_FILE = "src/lib/cn.ts"
const UNMATCHED = "--no-error-on-unmatched-pattern"

const input = ({ cwd, path }: { readonly cwd: string; readonly path: string }): unknown => ({
  cwd,
  tool_input: { file_path: path },
  tool_name: "Edit",
})

describe("editedProjectFiles", () => {
  it("names an edited file relative to the project, from an absolute path or one relative to the session's directory", () => {
    expect(editedProjectFiles({ input: input({ cwd: ROOT, path: `${ROOT}/${CODE_FILE}` }), root: ROOT })).toStrictEqual([CODE_FILE])
    expect(editedProjectFiles({ input: input({ cwd: `${ROOT}/src`, path: "lib/cn.ts" }), root: ROOT })).toStrictEqual([CODE_FILE])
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
    expect(formatCommands("README.md")).toStrictEqual([["fmt", UNMATCHED, "README.md"]])
  })
})
