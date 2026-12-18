import { describe, expect, it } from "vite-plus/test"

import { REPOSITORY_FACTS_DIRECTORY, literalType, repositoryFactsSources } from "~/src/platform/build/generate-repository-facts"

describe("literalType", () => {
  it("prints a value as its exact readonly type, so a table row keeps its columns and a list its entries", () => {
    expect(literalType({ "page-count": 2, rows: [["en-US", ["a", "b"], []]], title: "Docs" })).toBe(
      '{ readonly "page-count": 2; readonly "rows": readonly [readonly ["en-US", readonly ["a", "b"], readonly []]]; readonly "title": "Docs" }',
    )
  })

  it.each([
    [true, "true"],
    [null, "null"],
    [-1.5, "-1.5"],
    ['a "quoted" word', String.raw`"a \"quoted\" word"`],
  ])("prints the primitive %j as its literal type", (value, type) => {
    expect(literalType(value)).toBe(type)
  })
})

describe("repositoryFactsSources", () => {
  const sources = new Map(
    repositoryFactsSources({
      facts: { facts: { languages: 9 } },
      flows: { flowTables: { toBuild: [["sign-in", "<b>"]] } },
      tables: { checkSteps: ["generate:cn"], seededAccounts: [] },
    }),
  )

  it("writes one module per table group to .source/repository-facts, each export typed by a named type", () => {
    expect([...sources.keys()]).toStrictEqual(["facts", "flows", "tables"].map((name) => `${REPOSITORY_FACTS_DIRECTORY}/${name}.ts`))
    expect(sources.get(`${REPOSITORY_FACTS_DIRECTORY}/facts.ts`)).toBe(
      'export type Facts = { readonly "languages": 9 }\nexport const facts: Facts = {"languages":9}\n',
    )
    expect(sources.get(`${REPOSITORY_FACTS_DIRECTORY}/tables.ts`)).toBe(
      [
        'export type CheckSteps = readonly ["generate:cn"]',
        'export const checkSteps: CheckSteps = ["generate:cn"]',
        "export type SeededAccounts = readonly []",
        "export const seededAccounts: SeededAccounts = []",
        "",
      ].join("\n"),
    )
  })

  it("writes the flow and glossary tables, which only some docs pages load, as JSON that the browser parses", () => {
    expect(sources.get(`${REPOSITORY_FACTS_DIRECTORY}/flows.ts`)).toBe(
      [
        'export type FlowTables = { readonly "toBuild": readonly [readonly ["sign-in", "<b>"]] }',
        String.raw`export const flowTables: FlowTables = JSON.parse("{\"toBuild\":[[\"sign-in\",\"\u003cb\u003e\"]]}")`,
        "",
      ].join("\n"),
    )
  })
})
