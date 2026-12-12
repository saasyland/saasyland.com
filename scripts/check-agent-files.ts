import { execFileSync } from "node:child_process"
import { existsSync, globSync, readFileSync } from "node:fs"
import { basename, join, matchesGlob } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { FAILURE_EXIT_CODE } from "./run-command.ts"

export const AGENTS_FILE = "AGENTS.md"
export const CLAUDE_FILE = "CLAUDE.md"
export const CLAUDE_FILE_SOURCE = `@${AGENTS_FILE}\n`
export const AGENTS_FILE_MAX_WORDS = 1200

const PACKAGE_JSON = "package.json"
const VITE_CONFIG = "vite.config.ts"
const WHITESPACE = /\s+/u
const FENCED_CODE = /^```[\s\S]*?^```$/gmu
const INLINE_CODE = /`(?<code>[^`\n]+)`/gu
const LINK_TARGET = /\]\((?<target>[^)\s]+)\)/gu
const EXTERNAL = /^(?:https?:|mailto:|#|\/docs\/)/u
const RUN_SCRIPT = /^bun run (?<script>[\w:-]+)/u
const SCRIPT_FILE = /^bun (?<path>scripts\/[\w-]+\.ts)\b/u
const LINT_RULE = /^(?:[a-z]+(?:-[a-z]+)*\/)?(?:no|prefer|max|consistent|ban)-[a-z-]+$/u
const FILE_NAME = /\.(?:css|json|jsonc|lock|md|mdx|sql|toml|ts|tsx|txt|yml)$/u
const PLACEHOLDER = /<[^>]+>/gu

const scriptsSchema = zod.object({ scripts: zod.record(zod.string(), zod.string()) })

export interface AgentFiles {
  readonly agents: string
  readonly claude: string
  readonly exists: (path: string) => boolean
  readonly lintConfig: string
  readonly scripts: ReadonlySet<string>
}

const codeOf = (source: string): string[] =>
  [...source.replaceAll(FENCED_CODE, " ").matchAll(INLINE_CODE)].map(({ groups }) => groups?.["code"] ?? "")

const linksOf = (source: string): string[] =>
  [...source.matchAll(LINK_TARGET)]
    .map(({ groups }) => (groups?.["target"] ?? "").split("#")[0] ?? "")
    .filter((target) => !EXTERNAL.test(target))

const isPath = (code: string): boolean =>
  !code.includes(" ") && !code.includes("=") && !EXTERNAL.test(code) && (code.includes("/") || FILE_NAME.test(code))

const codeProblems = (code: string, { exists, lintConfig, scripts }: AgentFiles): string[] => {
  const script = RUN_SCRIPT.exec(code)?.groups?.["script"]
  const file = SCRIPT_FILE.exec(code)?.groups?.["path"] ?? code.replaceAll(PLACEHOLDER, "*")

  if (script !== undefined) {
    return scripts.has(script) ? [] : [`${AGENTS_FILE} runs bun run ${script}, which ${PACKAGE_JSON} does not define`]
  }

  if (LINT_RULE.test(code)) {
    return lintConfig.includes(`"${code}"`) ? [] : [`${AGENTS_FILE} names the lint rule ${code}, which ${VITE_CONFIG} does not configure`]
  }

  if (!SCRIPT_FILE.test(code) && !isPath(code)) {
    return []
  }

  return exists(file) ? [] : [`${AGENTS_FILE} names ${code}, which the repository does not hold`]
}

const claudeFileProblems = ({ claude }: AgentFiles): string[] => {
  if (claude === CLAUDE_FILE_SOURCE) {
    return []
  }

  return [`${CLAUDE_FILE} must hold only the line @${AGENTS_FILE}, so Claude Code reads the one instruction file`]
}

const wordProblems = ({ agents }: AgentFiles): string[] => {
  const words = agents.trim().split(WHITESPACE).length

  if (words <= AGENTS_FILE_MAX_WORDS) {
    return []
  }

  return [`${AGENTS_FILE} has ${String(words)} words, more than ${String(AGENTS_FILE_MAX_WORDS)}; move detail into the docs it links`]
}

export const agentFileProblems = (files: AgentFiles): string[] => {
  const codes = new Set(codeOf(files.agents))
  const links = new Set(linksOf(files.agents))

  return [
    ...claudeFileProblems(files),
    ...wordProblems(files),
    ...[...codes].flatMap((code) => codeProblems(code, files)),
    ...[...links].filter((target) => !files.exists(target)).map((target) => `${AGENTS_FILE} links to ${target}, which does not exist`),
  ]
}

const trackedNames = (root: string): ReadonlySet<string> =>
  new Set(
    execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" })
      .split("\n")
      .map((path) => basename(path)),
  )

const readScripts = (manifest: string): Readonly<Record<string, string>> => scriptsSchema.parse(JSON.parse(manifest)).scripts

const isTrackedName = (names: ReadonlySet<string>, pattern: string): boolean => [...names].some((name) => matchesGlob(name, pattern))

export const readAgentFiles = (root: string): AgentFiles => {
  const names = trackedNames(root)
  const read = (path: string): string => (existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : "")
  const scripts = Object.keys(readScripts(read(PACKAGE_JSON)))

  return {
    agents: read(AGENTS_FILE),
    claude: read(CLAUDE_FILE),
    exists: (path) => globSync(path, { cwd: root }).length > 0 || (!path.includes("/") && isTrackedName(names, path)),
    lintConfig: read(VITE_CONFIG),
    scripts: new Set(scripts),
  }
}

if (import.meta.main) {
  const problems = agentFileProblems(readAgentFiles(process.cwd()))

  for (const problem of problems) {
    console.error(problem)
  }

  if (problems.length > 0) {
    process.exitCode = FAILURE_EXIT_CODE
  } else {
    console.log(
      `✅ ${AGENTS_FILE} names only scripts, paths, lint rules and pages that exist, stays within ${String(AGENTS_FILE_MAX_WORDS)} words, and ${CLAUDE_FILE} imports it.`,
    )
  }
}
