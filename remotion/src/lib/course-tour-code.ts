const CODE = [
  "export const getCatalogue = createServerFn({ method: HTTP.METHOD.GET })",
  "  .middleware([withRequest])",
  '  .validator((input: Course["getCatalogue"]) => courseZodSchemas.getCatalogue.parse(input))',
  "  .handler(async ({ data: { locale } }) => {",
  "    const rows = await db",
  "      .select({",
  "        durationMs: sql<number>`coalesce(sum(${video.durationMs}), 0)`,",
  "        id: course.id,",
  "        kind: course.kind,",
  "        lessons: count(lesson.id),",
] as const

const KEYWORDS = new Set(["async", "await", "const", "export"])
const TOKEN = /("[^"]*"|`[^`]*`|[A-Za-z_$][\w$]*|\s+|.)/gu
const STRING = /^["`]/u
const NAME = /^[A-Za-z_$]/u

const tokenClass = (token: string): string => {
  if (KEYWORDS.has(token)) {
    return "text-ring"
  }
  if (STRING.test(token)) {
    return "text-chart-2"
  }

  return NAME.test(token) ? "text-foreground" : "text-muted-foreground"
}

export const CODE_LENGTH = CODE.join("").length

export const codeTokens = (line: string): { className: string; start: number; text: string }[] =>
  Array.from(line.matchAll(TOKEN), ({ 0: text, index: start }) => ({ className: tokenClass(text), start, text }))

export const typedLines = (typed: number): { shown: string; text: string }[] =>
  CODE.map((text, index) => {
    const before = CODE.slice(0, index).join("").length

    return { shown: text.slice(0, Math.max(0, typed - before)), text }
  })
