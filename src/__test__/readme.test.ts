import { CHOICE_GROUP, STACK_CHOICES, STACK_EXTRAS } from "@saasyland/stack"
import { API_BASE_PATH } from "@saasyland/stack/api"
import { TEMPLATE_SUPPORT } from "@saasyland/stack/cli"
import { execFileSync } from "node:child_process"
import { existsSync, globSync, readFileSync } from "node:fs"
import { basename, posix } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"
import { LIVE_SITE } from "~/src/modules/_core/constants/live-site"
import { LIVE_SITE_CHECKS } from "~/src/modules/_core/constants/live-site-checks"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { README } from "~/src/modules/_core/constants/readme"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { COURSE } from "~/src/modules/course/course.constants"
import { LICENSE } from "~/src/modules/license/license.constants"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { USER } from "~/src/modules/user/user.constants"

import { collectSeededAccounts } from "~/src/lib/build/repository-facts-collector"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { runCommand, systemExecutable } from "~/src/lib/programs/executables"
import { present } from "~/src/lib/testing/lib/present"
import { loadLocaleMessages } from "~/src/lib/translations/i18n-messages"

import { TEST_TWO_FACTOR_SECRET, TWO_FACTOR_TEST_EMAILS } from "~/e2e/data/accounts"
import { ROUTES } from "~/src/routes"

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"))

const README_TEXT = readFileSync("README.md", "utf8")
const MANIFEST = repositoryZodSchemas.packageManifest.parse(readJson("package.json"))
const SCRIPTS = Object.keys(MANIFEST.scripts)
const DEPENDENCIES = new Set([...Object.keys(MANIFEST.dependencies), ...Object.keys(MANIFEST.devDependencies)])
const LINT_CONFIG = readFileSync("vite.config.ts", "utf8")
const WORKFLOW_FILES = globSync(".github/workflows/*.yml").toSorted(codeUnitOrder)
const WORKFLOWS = WORKFLOW_FILES.map((path) => readFileSync(path, "utf8"))
const MESSAGES: unknown = loadLocaleMessages({ locale: I18N.DEFAULT_LOCALE })
const TRACKED_NAMES = new Set(
  execFileSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), ["ls-files"], { encoding: "utf8" })
    .split("\n")
    .map((path) => basename(path)),
)

const COUNT_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"]
const ORDINAL_WORDS = ["zeroth", "first", "second", "third", "fourth", "fifth", "sixth"]
const REPEAT_WORDS = ["never", "once", "twice"]
const RANGE_UNITS: Readonly<Record<string, string>> = { d: "days", m: "months" }
const NUMBER_WORD = new RegExp(
  `(?<![\\w-])(?:${[...COUNT_WORDS.slice(2), ...ORDINAL_WORDS.slice(2), ...REPEAT_WORDS.slice(2)].join("|")})(?![\\w-])`,
  "giu",
)
const NUMBER = /(?<![\w./:@-])\d+(?:[.:/]\d+)*[%+]?(?![\w-])/gu
const DATE = /\b(?:\d{1,2} )?(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\b/gu
const FENCED_CODE = /^ *```[\s\S]*?^ *```$/gmu
const LIST_MARKER = /^[ \t]*\d+\.\s/gmu
const SNAPSHOT = /^## Performance\n[\s\S]*?(?=^The following decisions)/gmu
const INLINE_CODE = /`(?<code>[^`\n]+)`/gu
const LINK_TARGET = /\]\((?<target>[^)\s]+)\)/gu
const AUTOLINK = /<https?:\/\/[^>]+>/gu
const COMMAND = /\bbun run (?<script>[\w:<>*|-]+)/gu
const SCRIPT_NAME = /^[a-z]+(?::[a-z<>*|-]+)+$/u
const LINT_RULE = /^[a-z-]+\/[a-z-]+$/u
const FILE_EXTENSION = /\.(?:css|html|json|jsonc|lock|md|mdx|nvmrc|png|ts|tsx|txt|webp|xml|yml)$/u
const PLACEHOLDER = /[<{*$|]/u
const STRUCTURE_BLOCK = /^```text\n(?<tree>[\s\S]*?)^```$/mu
const STRUCTURE_LINE = /^(?<indent> *)(?<name>\S+)/u
const EXTERNAL_LINK = /^(?:https?:|mailto:|#)/u
const EXTENSION_ONLY = /^\.[a-z]+$/u
const STRUCTURE_INDENT = 2
const TABLE_HEADER_LINES = 2
const CLI_TABLE = /^\| Question +\|[\s\S]*?\n\n/mu
const ARRIVING_COMBINATIONS = /^Not generated together yet: (?<combinations>.+)\.$/gmu
const CHECK_STEPS = /(?<=`bun run check` runs )[^\n]+, in that order\./u
const ROLES_SENTENCE = /The built-in application roles are [^;]+;/u
const DEFAULT_ROLE_SENTENCE = /new accounts receive `[^`]+`/u
const SCRIPT_STEP_SEPARATOR = " && "
const BUN_RUN_PREFIX = /^bun run /u
const LIST_SEPARATOR = ", "
const COMBINATION_SEPARATOR = " with "
const MENU_SEPARATOR = " · "
const NOTHING_LISTED = "—"
const NO_BREAK_SPACE = "\u00A0"
const WORKFLOW_NAME = /^name: (?<name>.+)$/mu
const WORKFLOW_TRIGGERS = /^on:\n(?<triggers>(?:[ \t].*\n|\n)*)/mu
const WORKFLOW_TRIGGER = /^ {2}(?<trigger>\w+):/gmu
const WORKFLOW_ROW = /^\| \[(?<name>[^\]]+)\]\((?<path>\.github\/workflows\/[\w-]+\.yml)\)/gmu
const REUSABLE_TRIGGER = "workflow_call"
const HEADING = /^#{1,6} (?<text>.+)$/gmu
const HEADING_ID = /(?<!\s)\s*\[#(?<id>[\w-]+)\]$/u
const MARKDOWN_LINK = /\[(?<text>[^[\]]*)\]\([^)]*\)/gu
const SLUG_DROPPED = /[^\p{L}\p{N} _-]/gu
const ANCHOR_LINK = /\]\((?<path>[^)\s#]*)#(?<anchor>[^)\s]+)\)/gu

const ACCEPTED = [
  "Article 11a",
  "103 Early Hints",
  "get `.2`, `.3`, and so on",
  "the last two say why",
  "a second import",
  "Importing it twice",
  "does not deploy twice",
  "`/index`",
  "`/_serverFn`",
]

const majorIn = (version: string): string => {
  const [major = ""] = version.split(".")

  return major
}

const majorOf = (packageName: string): string =>
  majorIn(testingZodSchemas.version.parse(readJson(`node_modules/${packageName}/package.json`)).version)

const greatestDivisor = ({ first, second }: { readonly first: number; readonly second: number }): number =>
  second === 0 ? first : greatestDivisor({ first: second, second: first % second })

const listOf = (items: readonly string[]): string => new Intl.ListFormat("en", { type: "conjunction" }).format(items)

const stringsOf = (value: unknown): string[] => {
  if (typeof value === "string") {
    return [value]
  }

  return typeof value === "object" && value ? Object.values(value).flatMap((nested) => stringsOf(nested)) : []
}

const RATIO_DIVISOR = greatestDivisor({ first: COURSE.COVER.SIZE.width, second: COURSE.COVER.SIZE.height })
const WCAG_VERSIONS = [
  ...new Set(
    [...readFileSync("e2e/fixtures/accessibility.ts", "utf8").matchAll(/"wcag(?<major>\d)(?<minor>\d?)a+"/gu)].map(
      ({ groups }) => `${groups?.["major"] ?? ""}.${(groups?.["minor"] ?? "").padEnd(1, "0")}`,
    ),
  ),
]
const SERVED_PATHS = new Set([
  ...stringsOf(ROUTES),
  ...LIVE_SITE_CHECKS.map(({ path }) => path),
  ...STATIC_FILES.IMMUTABLE_PATH_PREFIXES,
  API_BASE_PATH,
])
const SERVED_PREFIXES: readonly string[] = [STATIC_FILES.PATH_PREFIX.MEDIA, STATIC_FILES.PATH_PREFIX.COURSE_COVER]
const REMOTION_PORT = /--port=(?<port>\d+)/u.exec(readFileSync("remotion/package.json", "utf8"))?.groups?.["port"] ?? ""
const CLOUDFLARE_CREDENTIALS = readFileSync(".env.example", "utf8").match(/^CLOUDFLARE_\w+=/gmu)?.length ?? 0
const LOOPBACK_PORTS = new Set([
  LOCAL_SERVER.ADDRESS.PORT,
  ...Array.from(
    { length: LOCAL_SERVER.TEST_PORTS.LAST - LOCAL_SERVER.TEST_PORTS.FIRST + 1 },
    (_, index) => LOCAL_SERVER.TEST_PORTS.FIRST + index,
  ),
])

const equals =
  (expected: Readonly<Record<string, number | string>>) =>
  (groups: Readonly<Record<string, string>>): boolean =>
    Object.entries(expected).every(([group, value]) => groups[group] === String(value))

const CLAIMS: readonly {
  readonly name: string
  readonly pattern: RegExp
  readonly value: (groups: Readonly<Record<string, string>>) => boolean
}[] = [
  { name: "the Bun version", pattern: /\*\*Bun (?<version>[\d.]+)\*\*/gu, value: equals({ version: REPOSITORY_FACTS.bunVersion }) },
  {
    name: "the Node.js version",
    pattern: /\*\*Node\.js (?<version>[\d.]+) or newer\*\*/gu,
    value: equals({ version: REPOSITORY_FACTS.nodeVersion }),
  },
  {
    name: "the Node.js release line",
    pattern: /(?<![\d.])(?<version>[\d.]+) is the newest \w+ \d{4} release of the Node (?<major>\d+) LTS line/gu,
    value: equals({ major: majorIn(REPOSITORY_FACTS.nodeVersion), version: REPOSITORY_FACTS.nodeVersion }),
  },
  { name: "the test password", pattern: /the password `(?<password>[^`]+)`/gu, value: equals({ password: REPOSITORY_FACTS.testPassword }) },
  {
    name: "the seeded two-factor account and its key",
    pattern: /`(?<email>[^`]+)` uses two-factor authentication, [^:]+: add the key `(?<secret>[^`]+)`/gu,
    value: equals({ email: TWO_FACTOR_TEST_EMAILS.join(LIST_SEPARATOR), secret: TEST_TWO_FACTOR_SECRET }),
  },
  {
    name: "a loopback port",
    pattern: /(?:localhost|127\.0\.0\.1|-iTCP):(?<port>\d+)/gu,
    value: ({ port }) => LOOPBACK_PORTS.has(Number(port)),
  },
  {
    name: "the ports the test build trusts",
    pattern: /trusts port (?<local>\d+) and ports (?<first>\d+) to (?<last>\d+)/gu,
    value: equals({ first: LOCAL_SERVER.TEST_PORTS.FIRST, last: LOCAL_SERVER.TEST_PORTS.LAST, local: LOCAL_SERVER.ADDRESS.PORT }),
  },
  {
    name: "the browser suite's shards",
    pattern: /suite runs on (?<count>\w+) parallel shards/gu,
    value: equals({ count: COUNT_WORDS[REPOSITORY_FACTS.e2eShards] ?? "" }),
  },
  {
    name: "the coverage shards",
    pattern: /coverage run on (?<count>\w+) parallel shards/gu,
    value: equals({ count: COUNT_WORDS[REPOSITORY_FACTS.vitestShards] ?? "" }),
  },
  {
    name: "the emails per recipient and hour",
    pattern: /limited to (?<count>\w+) of each kind per hour/gu,
    value: equals({ count: COUNT_WORDS[RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max] ?? "" }),
  },
  {
    name: "the coverage threshold",
    pattern: /requires \*\*(?<threshold>\d+)% statements, branches, functions, and lines\*\*/gu,
    value: equals({ threshold: REPOSITORY_FACTS.coverageThreshold }),
  },
  {
    name: "the dashboard periods",
    pattern: /over the last (?<ranges>\d+ \w+, \d+ \w+ or \d+ \w+) in UTC/gu,

    value: ({ ranges }) =>
      ranges ===
      TIME_SERIES.PERIODS.map((range) => `${range.slice(0, -1)} ${RANGE_UNITS[range.slice(-1)] ?? ""}`)
        .join(", ")
        .replace(/, (?<last>[^,]+)$/u, " or $<last>"),
  },
  {
    name: "the course cover",
    pattern: /cropped to (?<width>\d+):(?<height>\d+) in the browser, stored in R2 at (?<widths>\w+) widths/gu,
    value: equals({
      height: COURSE.COVER.SIZE.height / RATIO_DIVISOR,
      width: COURSE.COVER.SIZE.width / RATIO_DIVISOR,
      widths: COUNT_WORDS[COURSE.COVER.WIDTHS.length] ?? "",
    }),
  },
  {
    name: "the checkout tiers",
    pattern: /the (?<count>\w+) checkout tiers/gu,
    value: equals({ count: COUNT_WORDS[LICENSE.TIERS.length] ?? "" }),
  },
  {
    name: "the journey's upgrade test",
    pattern: /A (?<ordinal>\w+) test upgrades Core/gu,
    value: equals({ ordinal: ORDINAL_WORDS[LICENSE.TIERS.length + 1] ?? "" }),
  },
  {
    name: "the Cloudflare credentials",
    pattern: /set the (?<count>\w+) `CLOUDFLARE_\*` credentials/gu,
    value: equals({ count: COUNT_WORDS[CLOUDFLARE_CREDENTIALS] ?? "" }),
  },
  {
    name: "the live check retries",
    pattern: /It retries each failing check (?<count>\w+)\./gu,
    value: equals({ count: REPEAT_WORDS[LIVE_SITE.RETRY_DELAYS_MS.length] ?? "" }),
  },
  { name: "the Remotion Studio port", pattern: /Remotion Studio runs on port (?<port>\d+)/gu, value: equals({ port: REMOTION_PORT }) },
  { name: "the React major", pattern: /React (?<major>\d+), TypeScript/gu, value: equals({ major: REPOSITORY_FACTS.reactMajor }) },
  { name: "the Tailwind CSS major", pattern: /Tailwind CSS (?<major>\d+)/gu, value: equals({ major: majorOf("tailwindcss") }) },
  { name: "the Video.js major", pattern: /Video\.js (?<major>\d+) playback/gu, value: equals({ major: majorOf("@videojs/react") }) },
  { name: "the CLI API base path", pattern: /under `(?<path>\/api\/[^`]+)`/gu, value: equals({ path: API_BASE_PATH }) },
  {
    name: "the WCAG versions",
    pattern: /WCAG (?<versions>[\d., and]+) A and AA/gu,
    value: ({ versions }) => versions === listOf(WCAG_VERSIONS).replace(", and", " and"),
  },
  {
    name: "the full checkout",
    pattern: /\(`(?<depth>fetch-depth: 0)`, in one request/gu,

    value: ({ depth = "" }) =>
      WORKFLOWS.some((workflow) => workflow.includes(depth)) && !WORKFLOWS.some((workflow) => workflow.includes("filter: tree:0")),
  },
  { name: "the local admin", pattern: /Sign in as `(?<email>[^`]+)` and open/gu, value: equals({ email: USER.LOCAL_ADMIN.EMAIL }) },
  { name: "the languages", pattern: /(?<!\d)(?<count>\d+) languages/gu, value: equals({ count: REPOSITORY_FACTS.languages }) },
  { name: "the languages badge", pattern: /badge\/languages-(?<count>\d+)-/gu, value: equals({ count: REPOSITORY_FACTS.languages }) },
  {
    name: "the coverage in the summary",
    pattern: /(?<!\d)(?<threshold>\d+)% code coverage/gu,
    value: equals({ threshold: REPOSITORY_FACTS.coverageThreshold }),
  },
  {
    name: "the coverage badge",
    pattern: /badge\/coverage-(?<threshold>\d+)%25-/gu,
    value: equals({ threshold: REPOSITORY_FACTS.coverageThreshold }),
  },
  {
    name: "the minimum release age",
    pattern: /at least (?<count>\w+) days old/gu,
    value: equals({ count: COUNT_WORDS[REPOSITORY_FACTS.minimumReleaseAgeDays] ?? "" }),
  },
  {
    name: "the refund window",
    pattern: /full refund within (?<days>\d+) days/gu,
    value: equals({ days: REFUND_TERMS.WITHDRAWAL_DAYS }),
  },
]

const claimProblems = (readme: string): string[] =>
  CLAIMS.flatMap(({ name, pattern, value }) => {
    const matches = [...readme.matchAll(pattern)]

    if (matches.length === 0) {
      return [`README.md no longer states ${name}`]
    }

    return matches
      .filter(({ groups = {} }) => !value(groups))
      .map(([text]) => `README.md states ${name} as "${text}", which the code contradicts`)
  })

const unverifiedNumbers = (readme: string): string[] => {
  let prose = readme

  for (const phrase of ACCEPTED) {
    prose = prose.replaceAll(phrase, " ")
  }

  for (const pattern of [...CLAIMS.map((claim) => claim.pattern), FENCED_CODE, SNAPSHOT, DATE, AUTOLINK, LINK_TARGET, LIST_MARKER]) {
    prose = prose.replaceAll(pattern, " ")
  }

  return [...(prose.match(NUMBER) ?? []), ...(prose.match(NUMBER_WORD) ?? [])]
}

const isScript = (name: string): boolean => {
  const [prefix = ""] = name.split(PLACEHOLDER)

  return name === prefix ? SCRIPTS.some((script) => isKeyPath({ name, script })) : SCRIPTS.some((script) => script.startsWith(prefix))
}

const isScriptFamily = (code: string): boolean => {
  const [family = ""] = code.split(":")

  return SCRIPTS.some((script) => script.startsWith(`${family}:`))
}

const commandProblems = (readme: string): string[] => {
  const names = [
    ...[...readme.matchAll(COMMAND)].map(({ groups }) => groups?.["script"] ?? ""),
    ...[...readme.matchAll(INLINE_CODE)]
      .map(({ groups }) => groups?.["code"] ?? "")
      .filter((code) => SCRIPT_NAME.test(code) && isScriptFamily(code)),
  ]

  return [...new Set(names)].filter((name) => !isScript(name)).map((name) => `README.md names ${name}, which package.json does not define`)
}

const isKeyPath = ({ name, script }: { readonly name: string; readonly script: string }): boolean =>
  script === name || script.startsWith(`${name}:`)

const isIgnored = (path: string): boolean =>
  runCommand({ args: ["check-ignore", "--quiet", path], command: systemExecutable({ name: PROGRAMS.SYSTEM.GIT }) }).status ===
  PROGRAMS.EXIT_CODE.SUCCESS

const isServedPath = (path: string): boolean => {
  const [, locale = ""] = path.split("/")
  const unlocalized = I18N.SUPPORTED_LOCALES.some((supported) => supported === locale) ? path.slice(locale.length + 1) : path

  return SERVED_PATHS.has(unlocalized) || SERVED_PREFIXES.some((prefix) => `${unlocalized}/`.startsWith(`${prefix}/`))
}

const pathProblem = (path: string): string[] => {
  if (path.startsWith("/")) {
    return isServedPath(path) ? [] : [`README.md names ${path}, which the Worker does not serve`]
  }

  if (path.startsWith("@")) {
    return DEPENDENCIES.has(path.split("/").slice(0, 2).join("/")) ? [] : [`README.md names ${path}, which package.json does not depend on`]
  }

  const exists = [path, `src/${path}`].some((candidate) => existsSync(candidate)) || TRACKED_NAMES.has(path) || isIgnored(path)

  if (exists || (EXTENSION_ONLY.test(path) && FILE_EXTENSION.test(path))) {
    return []
  }

  if (LINT_RULE.test(path)) {
    return LINT_CONFIG.includes(`"${path}"`) ? [] : [`README.md names ${path}, which vite.config.ts does not configure`]
  }

  return [`README.md names ${path}, which does not exist`]
}

const withoutFragment = (target = ""): string => {
  const [path = ""] = target.split("#")

  return path
}

const pathsOf = (readme: string): string[] => {
  const linked = [...readme.matchAll(LINK_TARGET)].map(({ groups }) => withoutFragment(groups?.["target"]))
  const quoted = [...readme.replaceAll(FENCED_CODE, " ").matchAll(INLINE_CODE)]
    .map(({ groups }) => withoutFragment(groups?.["code"]))
    .filter((code) => !code.includes(" ") && (code.includes("/") || FILE_EXTENSION.test(code)) && !SCRIPT_NAME.test(code))

  return [...linked, ...quoted].filter(
    (path) => Boolean(path) && !EXTERNAL_LINK.test(path) && !PLACEHOLDER.test(path) && !ACCEPTED.includes(`\`${path}\``),
  )
}

const structurePaths = (readme: string): string[] => {
  const parents: string[] = []

  return (STRUCTURE_BLOCK.exec(readme)?.groups?.["tree"] ?? "").split("\n").flatMap((line) => {
    const { indent = "", name } = STRUCTURE_LINE.exec(line)?.groups ?? {}
    const depth = indent.length / STRUCTURE_INDENT
    parents.length = depth
    parents.push(name ?? "")

    return name ? [posix.join(...parents).replaceAll(/\{\w+\}/gu, "*")] : []
  })
}

const listedCodes = ({ pattern, readme }: { readonly pattern: RegExp; readonly readme: string }): string[] => {
  const [passage = ""] = pattern.exec(readme) ?? []

  return [...passage.matchAll(INLINE_CODE)].map(({ groups }) => groups?.["code"] ?? "")
}

const messageAt = (key: string): string => {
  let node: unknown = MESSAGES

  for (const segment of key.split(".")) {
    node = repositoryZodSchemas.messageNode.parse(node)[segment]
  }

  return testingZodSchemas.text.parse(node).replaceAll(NO_BREAK_SPACE, " ")
}

const optionLabel = ({ choiceId, optionId }: { readonly choiceId: string; readonly optionId: string }): string =>
  messageAt(`stack.${choiceId}.options.${optionId}`)

const adminGroupLabel = (key: string): string => messageAt(`pages.admin.sidebar.groups.${key}`)

const cellOf = (labels: readonly string[]): string => (labels.length === 0 ? NOTHING_LISTED : labels.join(LIST_SEPARATOR))

const cliRow = ({
  choiceId,
  generated,
  optionIds,
}: {
  readonly choiceId: string
  readonly generated: readonly string[]
  readonly optionIds: readonly string[]
}): string[] => [
  messageAt(`stack.${choiceId}.label`),
  cellOf(optionIds.filter((optionId) => generated.includes(optionId)).map((optionId) => optionLabel({ choiceId, optionId }))),
  cellOf(optionIds.filter((optionId) => !generated.includes(optionId)).map((optionId) => optionLabel({ choiceId, optionId }))),
]

const tableRows = (table: string): string[][] =>
  table
    .trim()
    .split("\n")
    .slice(TABLE_HEADER_LINES)
    .map((row) =>
      row
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )

const triggersOf = (workflow: string): string[] =>
  [...(WORKFLOW_TRIGGERS.exec(workflow)?.groups?.["triggers"] ?? "").matchAll(WORKFLOW_TRIGGER)].map(
    ({ groups }) => groups?.["trigger"] ?? "",
  )

const STANDALONE_WORKFLOWS = WORKFLOW_FILES.map((path, index) => ({ path, source: WORKFLOWS[index] ?? "" }))
  .filter(({ source }) => triggersOf(source).some((trigger) => trigger !== REUSABLE_TRIGGER))
  .map(({ path, source }) => ({ name: WORKFLOW_NAME.exec(source)?.groups?.["name"] ?? "", path }))

const workflowProblems = (readme: string): string[] => {
  const listed = new Map([...readme.matchAll(WORKFLOW_ROW)].map(({ groups }) => [groups?.["path"] ?? "", groups?.["name"] ?? ""]))
  const unknown = [...listed.keys()]
    .filter((path) => !STANDALONE_WORKFLOWS.some((workflow) => workflow.path === path))
    .map((path) => `README.md lists ${path}, which does not run on its own`)

  return [
    ...STANDALONE_WORKFLOWS.flatMap(({ name, path }) => {
      const listedName = listed.get(path) ?? ""

      if (listedName.length === 0) {
        return [`README.md does not list ${path}`]
      }

      return listedName === name ? [] : [`README.md calls ${path} "${listedName}", which GitHub shows as "${name}"`]
    }),
    ...unknown,
  ]
}

const slugOf = (heading: string): string =>
  heading.replaceAll(MARKDOWN_LINK, "$<text>").toLowerCase().replaceAll(SLUG_DROPPED, "").replaceAll(" ", "-")

const headingIds = (markdown: string): Set<string> =>
  new Set(
    [...markdown.replaceAll(FENCED_CODE, " ").matchAll(HEADING)].map(({ groups }) => {
      const text = groups?.["text"] ?? ""

      return HEADING_ID.exec(text)?.groups?.["id"] ?? slugOf(text)
    }),
  )

const anchorProblems = (readme: string): string[] =>
  [...readme.matchAll(ANCHOR_LINK)].flatMap(({ groups }) => {
    const { anchor = "", path } = groups ?? {}

    if (path && EXTERNAL_LINK.test(path)) {
      return []
    }

    const target = path ? readFileSync(path, "utf8") : readme

    return headingIds(target).has(anchor) ? [] : [`README.md links ${path}#${anchor}, which has no such heading`]
  })

const LEGAL_PATHS = [
  ROUTES.AFFILIATES,
  ...SITE_NAVIGATION.FOOTER.filter(({ sections }) => !sections).flatMap(({ links }) => links.map(({ to }) => to)),
]

describe("README.md", () => {
  it("states only values the code defines", () => {
    expect(claimProblems(README_TEXT)).toStrictEqual([])
  })

  it("types no number that a claim does not check against the code", () => {
    expect(unverifiedNumbers(README_TEXT)).toStrictEqual([])
  })

  it("runs only scripts that package.json defines", () => {
    expect(commandProblems(README_TEXT)).toStrictEqual([])
  })

  it("names only files, routes and lint rules that exist", () => {
    expect([...new Set(pathsOf(README_TEXT))].flatMap((path) => pathProblem(path))).toStrictEqual([])
    expect(structurePaths(README_TEXT).filter((path) => globSync(path).length === 0)).toStrictEqual([])
  })

  it("lists the seeded accounts, the locales, the legal routes and the live checks the code defines", () => {
    expect(
      listedCodes({ pattern: /^\| Role[\s\S]*?\n\n/mu, readme: README_TEXT })
        .filter((code) => code.includes("@"))
        .toSorted(codeUnitOrder),
    ).toStrictEqual(
      collectSeededAccounts()
        .map(([email]) => email)
        .toSorted(codeUnitOrder),
    )
    expect(listedCodes({ pattern: /The supported locales are [^\n]+/u, readme: README_TEXT }).slice(0, -1)).toStrictEqual([
      ...I18N.SUPPORTED_LOCALES,
    ])
    expect(listedCodes({ pattern: /The public legal routes are [^.]+\./u, readme: README_TEXT }).toSorted(codeUnitOrder)).toStrictEqual(
      [...new Set(LEGAL_PATHS)].toSorted(codeUnitOrder),
    )
    expect(
      new Set(
        listedCodes({
          pattern: /it requests the paths that `LIVE_SITE_CHECKS` names [^\n]+?sign-in through `[^`]+`/u,
          readme: README_TEXT,
        }).filter((code) => code.startsWith("/")),
      ),
    ).toStrictEqual(new Set(LIVE_SITE_CHECKS.map(({ path }) => path)))
  })

  it("lists what the CLI's templates generate as TEMPLATE_SUPPORT in @saasyland/stack/cli says", () => {
    const generated: Readonly<Record<string, readonly string[]>> = TEMPLATE_SUPPORT.choices
    const [table] = present(CLI_TABLE.exec(README_TEXT))

    expect(tableRows(table)).toStrictEqual([
      ...STACK_CHOICES.map((choice) =>
        cliRow({
          choiceId: choice.id,
          generated: present(generated[choice.id]),
          optionIds: choice.options.map(({ id }) => id),
        }),
      ),
      cliRow({
        choiceId: CHOICE_GROUP.EXTRAS,
        generated: TEMPLATE_SUPPORT.extras,
        optionIds: STACK_EXTRAS.map(({ id }) => id),
      }),
    ])
    expect(
      [...README_TEXT.matchAll(ARRIVING_COMBINATIONS)].flatMap(({ groups }) => present(groups?.["combinations"]).split(LIST_SEPARATOR)),
    ).toStrictEqual(
      TEMPLATE_SUPPORT.arriving.map((rule) =>
        Object.entries(rule)
          .flatMap(([choiceId, optionIds]) => optionIds.map((optionId) => optionLabel({ choiceId, optionId })))
          .join(COMBINATION_SEPARATOR),
      ),
    )
  })

  it("lists the admin console's menu as ADMIN_NAVIGATION and its labels give it", () => {
    expect(README_TEXT).toContain(
      ADMIN_NAVIGATION.GROUPS.map(
        ({ items, key }) => `**${adminGroupLabel(key)}**: ${items.map(({ label }) => messageAt(label)).join(LIST_SEPARATOR)}`,
      ).join(MENU_SEPARATOR),
    )
  })

  it("names the roles and the default role that auth.access.ts defines", () => {
    expect(listedCodes({ pattern: ROLES_SENTENCE, readme: README_TEXT })).toStrictEqual([...AUTH.ROLES])
    expect(listedCodes({ pattern: DEFAULT_ROLE_SENTENCE, readme: README_TEXT })).toStrictEqual([AUTH.DEFAULT_ROLE])
  })

  it("lists the steps of bun run check in the order package.json runs them", () => {
    expect(listedCodes({ pattern: CHECK_STEPS, readme: README_TEXT })).toStrictEqual(
      testingZodSchemas.text
        .parse(MANIFEST.scripts["check"])
        .split(SCRIPT_STEP_SEPARATOR)
        .map((step) => step.replace(BUN_RUN_PREFIX, "")),
    )
  })

  it("lists every workflow that runs on its own under the name GitHub shows", () => {
    expect(workflowProblems(README_TEXT)).toStrictEqual([])
  })

  it("links only to headings that exist", () => {
    expect(anchorProblems(README_TEXT)).toStrictEqual([])
  })

  it("fails a stale workflow name and an anchor without a heading", () => {
    expect(workflowProblems(README_TEXT.replace("[CI](.github/workflows/ci.yml)", "[Main CI](.github/workflows/ci.yml)"))).toStrictEqual([
      'README.md calls .github/workflows/ci.yml "Main CI", which GitHub shows as "CI"',
    ])
    expect(workflowProblems("")).toContain("README.md does not list .github/workflows/ci.yml")
    expect(workflowProblems("| [E2E (reusable)](.github/workflows/e2e-reusable.yml) |")).toContain(
      "README.md lists .github/workflows/e2e-reusable.yml, which does not run on its own",
    )
    expect(anchorProblems("## Quick start\n\n[a](#quick-start) [b](#nowhere) [c](remotion/README.md#nowhere)")).toStrictEqual([
      "README.md links #nowhere, which has no such heading",
      "README.md links remotion/README.md#nowhere, which has no such heading",
    ])
  })

  it("fails a README that types a value the code no longer has", () => {
    const stale = README_TEXT.replace(`**Bun ${REPOSITORY_FACTS.bunVersion}**`, "**Bun 1.4.4**").replace(
      "ten parallel shards",
      "nine parallel shards",
    )

    expect(claimProblems(stale)).toStrictEqual([
      'README.md states the Bun version as "**Bun 1.4.4**", which the code contradicts',
      `README.md states the browser suite's shards as "suite runs on nine parallel shards", which the code contradicts`,
    ])
    expect(claimProblems("")).toContain("README.md no longer states the Bun version")
  })

  it("fails a number, a script or a path that nothing checks", () => {
    expect(unverifiedNumbers("Deploys take 7 minutes on five runners.")).toStrictEqual(["7", "five"])
    expect(commandProblems("Run `bun run db:wipe` or `orders:refund:<environment>`.")).toStrictEqual([
      "README.md names db:wipe, which package.json does not define",
      "README.md names orders:refund:<environment>, which package.json does not define",
    ])
    expect(
      ["src/lib/gone.ts", "/admin/payments", "radius/no-rounded", "/de-DE/docs", ".env.development"].flatMap((path) => pathProblem(path)),
    ).toStrictEqual([
      "README.md names src/lib/gone.ts, which does not exist",
      "README.md names /admin/payments, which the Worker does not serve",
      "README.md names radius/no-rounded, which vite.config.ts does not configure",
    ])
  })
})

describe("README pictures", () => {
  it("shows from .github/assets/ exactly the pictures that readme:media writes, so recording them again refreshes every one", () => {
    const shown = [...README_TEXT.matchAll(/\]\(\.github\/assets\/(?<file>[^/)]+)\)/gu)].map(([, file]) => file)

    expect(new Set(shown)).toStrictEqual(new Set(Object.values(README.MEDIA)))
  })
})
