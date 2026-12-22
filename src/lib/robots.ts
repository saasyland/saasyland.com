import * as zod from "zod"

import { ROBOTS_ANY_AGENT } from "~/src/modules/_core/constants/seo"

import { firstDifference } from "~/src/lib/sort-order"

const END_ANCHOR = "$"
const WILDCARD = "*"
const LAST_GROUP_INDEX = -1

const LINE_BREAK = /\r?\n/u
const COMMENT = /#.*/u
const DIRECTIVE = /^\s*(?<field>allow|disallow|user-agent)\s*:\s*(?<value>\S*)/iu
const REGEXP_SYNTAX = /[$()*+.?[\\\]^{|}]/gu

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
  const directive = directiveSchema.safeParse(DIRECTIVE.exec(line.replace(COMMENT, ""))?.groups)

  return directive.success ? [directive.data] : []
}

const addDirective = ({ directive: { field, value }, groups }: { readonly directive: Directive; readonly groups: Group[] }): Group[] => {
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
    groups = addDirective({ directive, groups })
  }

  return groups
}

export const parseRobotsRules = (robotsTxt: string): RobotsRule[] =>
  groupsOf(robotsTxt.split(LINE_BREAK).flatMap((line) => readDirective(line)))
    .filter(({ agents }) => agents.includes(ROBOTS_ANY_AGENT))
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

export const isAllowedByRobots = ({ pathname, rules }: { readonly pathname: string; readonly rules: readonly RobotsRule[] }): boolean => {
  const [governingRule] = rules.filter(({ path }) => toPattern(path).test(pathname)).toSorted(byPrecedence)

  return governingRule?.allow ?? true
}
