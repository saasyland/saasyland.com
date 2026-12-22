import { existsSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { HUMAN_REVIEW_PATHS } from "~/src/modules/_core/constants/human-review"

const SETTINGS_FILE = ".claude/settings.json"
const DIRECTORY_SUFFIX = "/"
const HOOK_SCRIPT = /^bun "\$CLAUDE_PROJECT_DIR\/(?<path>[^"]+)"(?: \/dev\/stdin)?$/u
const CARVE_OUT = "Read(!"
const ENV_FILES = "Read(.env*)"
const OPEN_PULL_REQUEST_RULES = ["Bash(gh pr create *)", "Bash(* gh pr create *)"]

const rulesSchema = zod.array(zod.string())
const hookSchema = zod.object({ command: zod.string(), timeout: zod.number().optional(), type: zod.literal("command") })
const hookGroupsSchema = zod.array(zod.object({ hooks: zod.array(hookSchema), matcher: zod.string().optional() }))
const settingsSchema = zod.object({
  hooks: zod.object({ PostToolUse: hookGroupsSchema, SessionStart: hookGroupsSchema }),
  permissions: zod.object({ ask: rulesSchema, deny: rulesSchema }),
})
const hookScriptSchema = zod.object({ path: zod.string() })

const SETTINGS = settingsSchema.parse(JSON.parse(readFileSync(SETTINGS_FILE, "utf8")))

const editRule = (path: string): string => {
  if (path.endsWith(DIRECTORY_SUFFIX)) {
    return `Edit(/${path}**)`
  }

  return `Edit(/${path})`
}

const hookScript = (command: string): string => hookScriptSchema.parse(HOOK_SCRIPT.exec(command)?.groups).path

describe("agent settings", () => {
  it("ask before every edit to a path under human review and before opening a pull request, and before nothing else", () => {
    expect(SETTINGS.permissions.ask).toStrictEqual([...HUMAN_REVIEW_PATHS.map((path) => editRule(path)), ...OPEN_PULL_REQUEST_RULES])
  })

  it("deny force pushes, skipped hooks, hand merges, deploys, version uploads, remote migrations, secrets and the secret files", () => {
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
        "Bash(bun run deploy*)",
        "Bash(bun run check:fix*)",
        "Bash(bun test *)",
        ENV_FILES,
        "Read(/.cloudflare/secrets.*)",
      ]),
    )
  })

  it("carve only the committed .env.example and .env.test out of the denied .env files, after the rule they narrow", () => {
    const { deny } = SETTINGS.permissions
    const carveOuts = deny.filter((rule) => rule.startsWith(CARVE_OUT))

    expect(carveOuts).toStrictEqual(["Read(!.env.example)", "Read(!.env.test)"])
    expect(carveOuts.filter((rule) => deny.indexOf(rule) < deny.indexOf(ENV_FILES))).toStrictEqual([])
  })

  it("run hook scripts that exist, through the project directory", () => {
    const commands = [...SETTINGS.hooks.PostToolUse, ...SETTINGS.hooks.SessionStart].flatMap(({ hooks }) =>
      hooks.map(({ command }) => command),
    )

    expect(commands.map((command) => hookScript(command)).filter((path) => !existsSync(path))).toStrictEqual([])
  })
})
