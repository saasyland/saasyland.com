import { existsSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { HUMAN_REVIEW_PATHS } from "~/src/data/human-review"

const SETTINGS_FILE = ".claude/settings.json"
const DIRECTORY_SUFFIX = "/"
const PROJECT_DIRECTORY = "$CLAUDE_PROJECT_DIR/"
const SCRIPT = /"\$CLAUDE_PROJECT_DIR\/(?<path>[^"]+)"/u

const rulesSchema = zod.array(zod.string())
const hookSchema = zod.object({ command: zod.string(), timeout: zod.number().optional(), type: zod.literal("command") })
const hookGroupSchema = zod.object({ hooks: zod.array(hookSchema), matcher: zod.string().optional() })
const hookGroupsSchema = zod.array(hookGroupSchema)
const settingsSchema = zod.object({
  hooks: zod.object({ PostToolUse: hookGroupsSchema, SessionStart: hookGroupsSchema }),
  permissions: zod.object({ ask: rulesSchema, deny: rulesSchema }),
})

const SETTINGS = settingsSchema.parse(JSON.parse(readFileSync(SETTINGS_FILE, "utf8")))

const editPattern = (path: string): string => (path.endsWith(DIRECTORY_SUFFIX) ? `${path}**` : path)

const editRule = (path: string): string => `Edit(/${editPattern(path)})`

const scriptOf = (command: string): string => SCRIPT.exec(command)?.groups?.["path"] ?? ""

describe("agent settings", () => {
  it("ask before every edit to a path under human review, and for nothing else", () => {
    expect(SETTINGS.permissions.ask).toStrictEqual(HUMAN_REVIEW_PATHS.map((path) => editRule(path)))
  })

  it("deny force pushes, skipped hooks, hand merges, deploys, remote migrations, secrets and the secret files", () => {
    expect(SETTINGS.permissions.deny).toStrictEqual(
      expect.arrayContaining([
        "Bash(git push --force *)",
        "Bash(git push * --force *)",
        "Bash(git push * +*)",
        "Bash(git * --no-verify *)",
        "Bash(git -c core.hooksPath*)",
        "Bash(gh pr merge *)",
        "Bash(* cf deploy*)",
        "Bash(* cf workers versions create*)",
        "Bash(* cf workers secrets*)",
        "Bash(* cf d1 migrations apply*)",
        "Bash(* --remote *)",
        "Bash(* --secrets-file*)",
        "Bash(bun run deploy:*)",
        "Bash(bun test *)",
        "Read(.env*)",
        "Read(!.env.test)",
        "Read(/.cloudflare/secrets.*)",
      ]),
    )
  })

  it("carve only .env.test out of the denied .env files, after the rule it narrows", () => {
    const { deny } = SETTINGS.permissions

    expect(deny.filter((rule) => rule.startsWith("Read(!"))).toStrictEqual(["Read(!.env.test)"])
    expect(deny.indexOf("Read(!.env.test)")).toBeGreaterThan(deny.indexOf("Read(.env*)"))
  })

  it("run hook scripts that exist, through the project directory", () => {
    const commands = [...SETTINGS.hooks.PostToolUse, ...SETTINGS.hooks.SessionStart].flatMap(({ hooks }) =>
      hooks.map(({ command }) => command),
    )

    expect(commands.every((command) => command.includes(PROJECT_DIRECTORY))).toBe(true)
    expect(commands.map((command) => scriptOf(command)).filter((path) => !existsSync(path))).toStrictEqual([])
  })
})
