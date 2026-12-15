import { describe, expect, it } from "vite-plus/test"

import { LOCAL_SERVER, TEST_SERVER_PORTS } from "~/src/data/local-server"

import { ALL_PORTS_TAKEN, editedProjectFiles, formatCommands, freePortMessage, testServerPorts } from "~/scripts/agent-hooks"

const ROOT = "/work/saasyland"

describe("editedProjectFiles", () => {
  it("names an edited file relative to the project, and nothing for a file outside it", () => {
    expect(editedProjectFiles({ cwd: ROOT, tool_input: { file_path: `${ROOT}/src/lib/cn.ts` } }, ROOT)).toStrictEqual(["src/lib/cn.ts"])
    expect(editedProjectFiles({ cwd: `${ROOT}/src`, tool_input: { file_path: "lib/cn.ts" } }, ROOT)).toStrictEqual(["src/lib/cn.ts"])
    expect(editedProjectFiles({ cwd: ROOT, tool_input: { file_path: "/work/notes.md" } }, ROOT)).toStrictEqual([])
    expect(editedProjectFiles({ cwd: ROOT, tool_input: { file_path: "/work" } }, ROOT)).toStrictEqual([])
  })
})

describe("formatCommands", () => {
  it("formats every edited file and lints the code files", () => {
    expect(formatCommands("src/lib/cn.ts")).toStrictEqual([
      ["fmt", "src/lib/cn.ts"],
      ["lint", "--fix", "src/lib/cn.ts"],
    ])
    expect(formatCommands("README.md")).toStrictEqual([["fmt", "README.md"]])
  })
})

describe("freePortMessage", () => {
  it("names the first test port nothing listens on", () => {
    expect(freePortMessage((port) => port === TEST_SERVER_PORTS.FIRST)).toBe(
      `Free browser test port: ${String(TEST_SERVER_PORTS.FIRST + 1)}. Run browser tests with PLAYWRIGHT_BASE_URL=http://${LOCAL_SERVER.HOST}:${String(TEST_SERVER_PORTS.FIRST + 1)}.`,
    )
  })

  it("says so when every test port is taken", () => {
    expect(freePortMessage(() => true)).toBe(ALL_PORTS_TAKEN)
    expect(testServerPorts()).toHaveLength(TEST_SERVER_PORTS.LAST - TEST_SERVER_PORTS.FIRST + 1)
  })
})
