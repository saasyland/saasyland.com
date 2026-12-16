import type { StaticHeaderRule } from "~/src/modules/_core/constants/static-headers"

const INDENT = "  "

export const staticHeadersFile = (rules: readonly StaticHeaderRule[]): string =>
  `${rules
    .map(({ headers, path }) => [path, ...Object.entries(headers).map(([name, value]) => `${INDENT}${name}: ${value}`)].join("\n"))
    .join("\n\n")}\n`
