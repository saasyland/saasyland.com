import { existsSync, globSync, readFileSync } from "node:fs"
import { basename } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { HUMAN_REVIEW_LABEL, HUMAN_REVIEW_PATHS } from "~/src/data/human-review"

const DIRECTORY_SUFFIX = "/"
const HOOK_COMMAND = /^bun "\$CLAUDE_PROJECT_DIR\/(?<script>scripts\/[\w-]+\.ts)"$/u
const BACKTICKED = /`(?<path>[^`]+)`/gu
const LABEL_SEPARATOR = ": "
const HUMAN_REVIEW_HEADING = "## Human review required"

const hookSchema = zod.object({ command: zod.string(), type: zod.literal("command") })
const hookGroupSchema = zod.object({ hooks: zod.array(hookSchema), matcher: zod.string().optional() })
const rulesSchema = zod.array(zod.string())
const settingsSchema = zod.object({
  hooks: zod.record(zod.string(), zod.array(hookGroupSchema)),
  permissions: zod.object({ ask: rulesSchema, deny: rulesSchema }),
})
const scriptSchema = zod.object({ script: zod.string() })

const SETTINGS = settingsSchema.parse(JSON.parse(readFileSync(".claude/settings.json", "utf8")))

const editRule = (path: string): string => (path.endsWith(DIRECTORY_SUFFIX) ? `Edit(/${path}**)` : `Edit(/${path})`)

const agentsFilePaths = (): string[] => {
  const [, section = ""] = readFileSync("AGENTS.md", "utf8").split(HUMAN_REVIEW_HEADING)
  const [body = ""] = section.split("\n## ")

  return body
    .split("\n")
    .filter((line) => line.startsWith("- "))
    .flatMap((line) => [...(line.split(LABEL_SEPARATOR)[0] ?? "").matchAll(BACKTICKED)].map(({ groups }) => groups?.["path"] ?? ""))
}

describe(".claude/settings.json", () => {
  it("asks a person before an agent edits any path on the human-review list", () => {
    expect(SETTINGS.permissions.ask).toStrictEqual(HUMAN_REVIEW_PATHS.map((path) => editRule(path)))
  })

  it("denies force pushes, skipped git hooks, hand merges, deploys, remote migrations and secrets", () => {
    expect(SETTINGS.permissions.deny).toStrictEqual(
      expect.arrayContaining([
        "Bash(git push --force *)",
        "Bash(git push * --force)",
        "Bash(git push -f *)",
        "Bash(git * --no-verify *)",
        "Bash(git -c core.hooksPath*)",
        "Bash(gh pr merge*)",
        `Bash(gh * ${HUMAN_REVIEW_LABEL}*)`,
        "Bash(* wrangler deploy *)",
        "Bash(* wrangler secret *)",
        "Bash(* --remote *)",
        "Bash(bun run deploy*)",
        "Bash(bun run check:fix*)",
        "Bash(bun test *)",
      ]),
    )
  })

  it("denies reading every env file except the committed example and test files", () => {
    const { deny } = SETTINGS.permissions
    const envFiles = deny.indexOf("Read(.env.*)")

    expect(deny).toContain("Read(.env)")
    expect(envFiles).toBeGreaterThan(-1)
    expect(deny.indexOf("Read(!.env.example)")).toBeGreaterThan(envFiles)
    expect(deny.indexOf("Read(!.env.test)")).toBeGreaterThan(envFiles)
    expect(deny).toStrictEqual(expect.arrayContaining(["Read(.dev.vars*)", "Read(/.wrangler/secrets.*)"]))
  })

  it("runs every hook from a script in scripts/ that has a test of its own", () => {
    const commands = Object.values(SETTINGS.hooks).flatMap((groups) => groups.flatMap(({ hooks }) => hooks.map(({ command }) => command)))

    expect(commands.length).toBeGreaterThan(0)
    for (const command of commands) {
      const { script } = scriptSchema.parse(HOOK_COMMAND.exec(command)?.groups)

      expect(existsSync(script)).toBe(true)
      expect(existsSync(`src/__test__/${basename(script, ".ts")}.test.ts`)).toBe(true)
    }
  })
})

describe("HUMAN_REVIEW_PATHS", () => {
  it("is the list AGENTS.md gives under Human review required", () => {
    expect(agentsFilePaths().toSorted()).toStrictEqual([...HUMAN_REVIEW_PATHS].toSorted())
  })

  it("tells agents in AGENTS.md that only a person adds the human-review label", () => {
    expect(readFileSync("AGENTS.md", "utf8")).toContain(`\`${HUMAN_REVIEW_LABEL}\` label; never add it yourself`)
  })

  it("names only paths the repository holds", () => {
    for (const path of HUMAN_REVIEW_PATHS) {
      expect(globSync(path.endsWith(DIRECTORY_SUFFIX) ? `${path}*` : path), path).not.toStrictEqual([])
    }
  })
})
