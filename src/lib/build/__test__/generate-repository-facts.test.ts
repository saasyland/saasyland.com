import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"

import { PLAYWRIGHT } from "~/src/integrations/playwright/playwright.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BUILD } from "~/src/modules/_core/constants/build"
import { GIT_HOOKS } from "~/src/modules/_core/constants/git-hooks"

import { generateRepositoryFacts, literalType, repositoryFactsSources } from "~/src/lib/build/generate-repository-facts"
import { readBrowserTestList } from "~/src/lib/checks/flow-inventory"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

vi.mock(import("~/src/lib/checks/flow-inventory"), async (importOriginal) => ({
  ...(await importOriginal()),
  readBrowserTestList: vi.fn<() => Promise<string>>(),
}))

describe(literalType, () => {
  it("prints a value as its exact readonly type, so a table row keeps its columns and a list its entries", () => {
    expect(literalType({ "page-count": 2, rows: [[I18N.SUPPORTED_LOCALE.EN_US, ["a", "b"], []]], title: "Docs" })).toBe(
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

describe(repositoryFactsSources, () => {
  const sources = new Map(
    repositoryFactsSources({
      facts: { facts: { languages: 9 } },
      flows: { flowTables: { toBuild: [["sign-in", "<b>"]] } },
      tables: { checkSteps: ["generate:cn"], seededAccounts: [] },
    }),
  )

  it("writes one module per table group to .source/repository-facts, each export typed by a named type", () => {
    expect([...sources.keys()]).toStrictEqual(["facts", "flows", "tables"].map((name) => `${BUILD.REPOSITORY_FACTS_DIRECTORY}/${name}.ts`))
    expect(sources.get(`${BUILD.REPOSITORY_FACTS_DIRECTORY}/facts.ts`)).toBe(
      'export type Facts = { readonly "languages": 9 }\nexport const facts: Facts = {"languages":9}\n',
    )
    expect(sources.get(`${BUILD.REPOSITORY_FACTS_DIRECTORY}/tables.ts`)).toBe(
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
    expect(sources.get(`${BUILD.REPOSITORY_FACTS_DIRECTORY}/flows.ts`)).toBe(
      [
        'export type FlowTables = { readonly "toBuild": readonly [readonly ["sign-in", "<b>"]] }',
        String.raw`export const flowTables: FlowTables = JSON.parse("{\"toBuild\":[[\"sign-in\",\"\u003cb\u003e\"]]}")`,
        "",
      ].join("\n"),
    )
  })
})

describe(generateRepositoryFacts, () => {
  const SPEC = "sign-in.spec.ts"
  const listing = {
    errors: [],
    suites: [
      {
        specs: [
          { file: SPEC, tests: [{ expectedStatus: PLAYWRIGHT.EXPECTED_STATUS.PASSED }], title: "signs in" },
          { file: SPEC, tests: [{ expectedStatus: PLAYWRIGHT.EXPECTED_STATUS.SKIPPED }], title: "signs in with a passkey" },
        ],
        title: SPEC,
      },
    ],
  }

  it("writes the facts, flow, glossary, skills and table modules that the docs import, counting the browser tests Playwright lists", async () => {
    const destination = createContentDirectory({})
    vi.mocked(readBrowserTestList).mockResolvedValue(JSON.stringify(listing))

    await generateRepositoryFacts(destination)

    const directory = join(destination, BUILD.REPOSITORY_FACTS_DIRECTORY)
    const facts = readFileSync(join(directory, "facts.ts"), "utf8")

    expect(readBrowserTestList).toHaveBeenCalledOnce()
    expect(readdirSync(directory).toSorted(codeUnitOrder)).toStrictEqual(["facts.ts", "flows.ts", "glossary.ts", "skills.ts", "tables.ts"])
    expect(facts).toMatch(/^export type Facts = \{ .*readonly "e2eTests": 2;/u)
    expect(readFileSync(join(directory, "tables.ts"), "utf8")).toContain(
      `export const commitEmojis: CommitEmojis = ${JSON.stringify(GIT_HOOKS.COMMIT_EMOJIS)}\n`,
    )
    expect(readFileSync(join(directory, "flows.ts"), "utf8")).toMatch(
      /^export type FlowTables = .*\nexport const flowTables: FlowTables = JSON\.parse\(/u,
    )
  })
})
