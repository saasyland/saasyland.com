import type { StaticHeaders } from "~/src/modules/_core/types/static-headers"

const INDENT = "  "

export const staticHeadersFile = (rules: readonly StaticHeaders["rule"][]): string =>
  `${rules
    .map(({ headers, path }) => [path, ...Object.entries(headers).map(([name, value]) => `${INDENT}${name}: ${value}`)].join("\n"))
    .join("\n\n")}\n`
