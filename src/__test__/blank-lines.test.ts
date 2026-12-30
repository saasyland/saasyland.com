import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import { type ESTree, Visitor, parseSync } from "vite/rolldown/utils"

import { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"

import { unwrapped } from "~/src/lib/translations/source-values"

const CODE_FILES = globSync(["*.ts", "{e2e,scripts,src}/**/*.{ts,tsx}"], {
  exclude: [
    "e2e/specs/__screenshots__/**",
    "src/**/*.d.*",
    "src/integrations/drizzle-orm/migrations/**",
    "src/presentation/components/shadcn/**",
    "src/routeTree.gen.ts",
  ],
})

const NEXT_LINE = /^,\n\s*$/u

const BLANK_LINE = /^,\n\s*\n/u

const FUNCTION_OVER_LINES = "{\n  loader: () => {\n    load()\n  },"

const misplacedBlankLines = ({ file, source }: { readonly file: string; readonly source: string }): string[] => {
  const misplaced: string[] = []

  const isFunctionOverLines = (property: ESTree.ObjectPropertyKind): boolean =>
    property.type === "Property" &&
    SYNTAX_TREE.FUNCTIONS.has(unwrapped(property.value).type) &&
    source.slice(property.start, property.end).includes("\n")

  new Visitor({
    ObjectExpression: ({ properties }) => {
      const pairs = properties.flatMap((previous, index) =>
        properties.slice(index + 1, index + 2).map((next) => ({ gap: source.slice(previous.end, next.start), next, previous })),
      )
      const wrong = pairs.filter(
        ({ gap, next, previous }) =>
          NEXT_LINE.test(gap) && BLANK_LINE.test(gap) !== (isFunctionOverLines(previous) || isFunctionOverLines(next)),
      )

      misplaced.push(...wrong.map(({ next }) => `${file}:${source.slice(0, next.start).split("\n").length}`))
    },
  }).visit(parseSync(file, source).program)

  return misplaced
}

describe("the blank lines between the properties of an object", () => {
  it("stand on each side of a function that spans lines, and nowhere else", () => {
    expect(CODE_FILES.flatMap((file) => misplacedBlankLines({ file, source: readFileSync(file, "utf8") }))).toStrictEqual([])
  })

  it.each([
    { fault: "a missing one after a function", line: 5, text: `${FUNCTION_OVER_LINES}\n  head,\n}` },
    { fault: "a missing one before a function", line: 3, text: "{\n  head,\n  loader() {\n    load()\n  },\n}" },
    {
      fault: "a missing one after a function with a type",
      line: 5,
      text: "{\n  loader: (() => {\n    load()\n  }) satisfies Loader,\n  head,\n}",
    },
    { fault: "a needless one between two values", line: 4, text: "{\n  component,\n\n  head,\n}" },
    { fault: "a needless one after a function on one line", line: 4, text: "{\n  loader: () => load(),\n\n  head,\n}" },
  ])("finds $fault", ({ line, text }) => {
    expect(misplacedBlankLines({ file: "sample.ts", source: `create(${text})` })).toStrictEqual([`sample.ts:${line}`])
  })

  it.each([`${FUNCTION_OVER_LINES}\n\n  head,\n}`, "{\n  component,\n  head,\n}", "{ component, head }"])("accepts %j", (text) => {
    expect(misplacedBlankLines({ file: "sample.ts", source: `create(${text})` })).toStrictEqual([])
  })
})
