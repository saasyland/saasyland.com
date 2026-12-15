import * as zod from "zod"

import { firstDifference } from "~/src/lib/sort-order"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ANY_AGENT = "*"
const END_ANCHOR = "$"
const WILDCARD = "*"
const LAST_GROUP_INDEX = -1

const LINE_BREAK = /\r?\n/u
const COMMENT = /#.*/u
const DIRECTIVE = /^\s*(?<field>allow|disallow|user-agent)\s*:\s*(?<value>\S*)/iu
const REGEXP_SYNTAX = /[$()*+.?[\\\]^{|}]/gu

const LAYOUT_ROUTE_IDS = ["/_landing", "/_site"] as const

export const PRODUCTION_ROBOTS_TXT = [
  `User-agent: ${ANY_AGENT}`,
  "Allow: /",
  ...LAYOUT_ROUTE_IDS.map((routeId) => `Disallow: ${routeId}`),
  "",
  `Sitemap: ${APP_URL}${ROUTES.SITEMAPS.INDEX}`,
  "",
].join("\n")

export const NON_PRODUCTION_ROBOTS_TXT = "User-agent: *\nDisallow: /*\n"

const FIELD = {
  ALLOW: "allow",
  USER_AGENT: "user-agent",
} as const

export interface RobotsRule {
  readonly allow: boolean
  readonly path: string
}

const directiveSchema = zod.object({ field: zod.string().toLowerCase(), value: zod.string() })

type Directive = zod.infer<typeof directiveSchema>

interface Group {
  readonly agents: string[]
  readonly rules: RobotsRule[]
}

const readDirective = (line: string): Directive[] => {
  const match = DIRECTIVE.exec(line.replace(COMMENT, ""))

  return match === null ? [] : [directiveSchema.parse(match.groups)]
}

const addDirective = (groups: Group[], { field, value }: Directive): Group[] => {
  const current = groups.at(LAST_GROUP_INDEX)

  if (field !== FIELD.USER_AGENT) {
    current?.rules.push({ allow: field === FIELD.ALLOW, path: value })
    return groups
  }

  if (current?.rules.length === 0) {
    current.agents.push(value)
    return groups
  }

  return [...groups, { agents: [value], rules: [] }]
}

const groupsOf = (directives: readonly Directive[]): Group[] => {
  let groups: Group[] = []

  for (const directive of directives) {
    groups = addDirective(groups, directive)
  }

  return groups
}

export const parseRobotsRules = (robotsTxt: string): RobotsRule[] =>
  groupsOf(robotsTxt.split(LINE_BREAK).flatMap((line) => readDirective(line)))
    .filter(({ agents }) => agents.includes(ANY_AGENT))
    .flatMap(({ rules }) => rules)
    .filter(({ path }) => path.length > 0)

const toPattern = (path: string): RegExp => {
  const anchored = path.endsWith(END_ANCHOR)
  const body = anchored ? path.slice(0, -END_ANCHOR.length) : path
  const source = body
    .split(WILDCARD)
    .map((part) => part.replaceAll(REGEXP_SYNTAX, String.raw`\$&`))
    .join(".*")

  return new RegExp(`^${source}${anchored ? END_ANCHOR : ""}`, "u")
}

const byPrecedence = (first: RobotsRule, second: RobotsRule): number =>
  firstDifference(second.path.length - first.path.length, Number(second.allow) - Number(first.allow))

export const isAllowedByRobots = (rules: readonly RobotsRule[], pathname: string): boolean =>
  rules
    .filter(({ path }) => toPattern(path).test(pathname))
    .toSorted(byPrecedence)
    .at(0)?.allow ?? true
