import { existsSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"

import { readJson } from "~/src/lib/programs/read-json"

const SETTINGS_FILE = ".claude/settings.json"
const HOOK_SCRIPT = /^bun "\$CLAUDE_PROJECT_DIR\/(?<path>[^"]+)"(?: \/dev\/stdin)?$/u
const CARVE_OUT = "Read(!"
const ENV_FILES = "Read(.env*)"

const SETTINGS = readJson({ path: SETTINGS_FILE, schema: repositoryZodSchemas.agentSettings })

const hookScript = (command: string): string => repositoryZodSchemas.listedPath.parse(HOOK_SCRIPT.exec(command)?.groups).path

describe("agent settings", () => {
  it("ask before every edit to an environment file, and before nothing else", () => {
    expect(SETTINGS.permissions.ask).toStrictEqual(["Edit(/.env*)"])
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
