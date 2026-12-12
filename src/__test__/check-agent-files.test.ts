import { describe, expect, it } from "vite-plus/test"

import { AGENTS_FILE_MAX_WORDS, type AgentFiles, CLAUDE_FILE_SOURCE, agentFileProblems, readAgentFiles } from "~/scripts/check-agent-files"

const EXISTING = new Set(["AGENTS.md", "content/docs/conventions/routes.en-US.mdx", "src/modules/course", "auth.access.ts"])

const agentFiles = (agents: string, overrides: Partial<AgentFiles> = {}): AgentFiles => ({
  agents,
  claude: CLAUDE_FILE_SOURCE,
  exists: (path) => EXISTING.has(path) || path === "src/integrations/*/",
  linkOf: () => "",
  lintConfig: '"code-style/no-comments": "error", "no-magic-numbers": "error"',
  locales: [],
  locked: new Set(),
  pages: [],
  read: () => "",
  scripts: new Set(["check", "check:flows"]),
  skills: [],
  ...overrides,
})

describe("agentFileProblems", () => {
  it("accepts a file that names only scripts, paths, lint rules and pages that exist", () => {
    const agents = [
      "Run `bun run check` and `bun run check:flows`.",
      "Copy `src/modules/course`; vendors live in `src/integrations/<vendor>/`; see `auth.access.ts`.",
      "Enforced by `code-style/no-comments` and `no-magic-numbers`; values such as `COURSE_STATUS.DRAFT` and `Promise.all` are code.",
      "Read [routes](content/docs/conventions/routes.en-US.mdx), [the site](https://saasyland.com) and [the docs](/docs/agents).",
      "```sh\nbun run missing\n```",
    ].join("\n")

    expect(agentFileProblems(agentFiles(agents))).toStrictEqual([])
  })

  it("names every script, path, lint rule and link that is gone", () => {
    const agents = "Run `bun run gone`, read `src/gone.ts`, obey `radius/no-gone` and open [a page](content/docs/gone.en-US.mdx)."

    expect(agentFileProblems(agentFiles(agents))).toStrictEqual([
      "AGENTS.md runs bun run gone, which package.json does not define",
      "AGENTS.md names src/gone.ts, which the repository does not hold",
      "AGENTS.md names the lint rule radius/no-gone, which vite.config.ts does not configure",
      "AGENTS.md links to content/docs/gone.en-US.mdx, which does not exist",
    ])
  })

  it("checks the script a bun command runs", () => {
    expect(agentFileProblems(agentFiles("Queue it with `bun scripts/enqueue-pr.ts <number>`."))).toStrictEqual([
      "AGENTS.md names bun scripts/enqueue-pr.ts <number>, which the repository does not hold",
    ])
  })

  it("fails a CLAUDE.md that holds more than the import, and an AGENTS.md over its word budget", () => {
    const long = Array.from({ length: AGENTS_FILE_MAX_WORDS + 1 }, () => "word").join(" ")

    expect(agentFileProblems(agentFiles(long, { claude: "# Notes\n" }))).toStrictEqual([
      "CLAUDE.md must hold only the line @AGENTS.md, so Claude Code reads the one instruction file",
      `AGENTS.md has ${String(AGENTS_FILE_MAX_WORDS + 1)} words, more than ${String(AGENTS_FILE_MAX_WORDS)}; move detail into the docs it links`,
    ])
  })
})

describe("the repository's agent files", () => {
  it("pass the check", () => {
    expect(agentFileProblems(readAgentFiles("."))).toStrictEqual([])
  })
})
