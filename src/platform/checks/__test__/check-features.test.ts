import { existsSync, globSync, mkdirSync, readFileSync, readlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import {
  type ScriptTargets,
  checkFeatures,
  danglingScripts,
  featureRemoval,
  isInFootprint,
  problemLines,
  removedFeatures,
  removedNames,
  removedNamespaces,
} from "~/src/platform/checks/check-features"
import { type CommandResult, FAILURE_EXIT_CODE, runCommand } from "~/src/platform/executables"
import { FEATURE, FEATURES, FEATURE_SCENARIO, FEATURE_SCENARIOS, type FeatureScenario } from "~/src/platform/features/features"
import { pruneProject } from "~/src/platform/features/prune-references"
import { PACKAGE_FILE } from "~/src/platform/features/prune-scripts"
import { createTrackedDirectory } from "~/src/platform/testing/lib/content-directory"
import { present } from "~/src/platform/testing/lib/present"
import { captureProgramOutput, withScriptArguments } from "~/src/platform/testing/lib/program-output"

vi.mock(import("~/src/platform/executables"), async (importOriginal) => ({
  ...(await importOriginal()),
  runCommand: vi.fn<typeof runCommand>(),
}))

const ACCESS_FILE = "src/integrations/better-auth/auth.access.ts"
const ROUTES_FILE = "src/routes.ts"
const COURSES_PAGE = "src/routes/_site._marketing.courses.tsx"
const PAGE = "src/presentation/components/custom/probe.tsx"
const GENERATED = "src/routeTree.gen.ts"
const CONFIRM_MESSAGES = "messages/en-US/pages.newsletter.confirm.json"
const LANDING_MESSAGES = "messages/en-US/pages.landing.json"
const SOURCES: Readonly<Record<string, string>> = {
  [GENERATED]: 'import { ROUTES } from "./routes.ts"\n',
  [PAGE]:
    'import { ROUTES } from "~/src/routes"\n\nexport const LINKS = [ROUTES.HOME, ROUTES.NEWSLETTER.CONFIRM, ROUTES.AUTH.INVITE]\nexport const NAMESPACES = ["pages.landing", "pages.newsletter.confirm"]\nexport const PAGE = ROUTES.NEWSLETTER.BASE\n',
  [ROUTES_FILE]: [
    'const ADMIN = "/admin"',
    'const NEWSLETTER = "/newsletter"',
    "",
    "export const ROUTES = {",
    "  ADMIN: {",
    "    INDEX: ADMIN,",
    '    NEWSLETTER: { COMPOSE: "/admin/newsletter/compose", INDEX: "/admin/newsletter", ISSUES: "/admin/newsletter/issues" },',
    '    USERS: { ALL: "/admin/users/all", INVITATIONS: "/admin/users/invitations" },',
    "  },",
    '  API: { AUTH: { ACCEPT_INVITATION: "/invitation/accept", GET_SESSION: "/get-session" } },',
    '  AUTH: { INVITE: "/auth/invite", SIGN_IN: "/auth/sign-in" },',
    '  HOME: "/",',
    '  NEWSLETTER: { BASE: NEWSLETTER, CONFIRM: "/newsletter/confirm", UNSUBSCRIBE: "/newsletter/unsubscribe" },',
    "} as const",
    "",
    "export const REQUEST_RENDERED_ROUTES: readonly string[] = [ROUTES.ADMIN.INDEX, ROUTES.NEWSLETTER.BASE]",
    "",
  ].join("\n"),
}
const FILES = [GENERATED, PAGE, ROUTES_FILE, CONFIRM_MESSAGES, LANDING_MESSAGES]
const PROJECT = { generated: new Set([GENERATED]), read: (file: string): string => SOURCES[file] ?? "" }

describe("removedFeatures", () => {
  it("removes every feature that requires a removed one, directly or through another, and sorts them", () => {
    expect(removedFeatures([FEATURE.LEGAL])).toStrictEqual([FEATURE.ANALYTICS, FEATURE.CATALOGUE, FEATURE.LEGAL, FEATURE.LICENSE])
    expect(removedFeatures([FEATURE.POLAR])).toStrictEqual([
      FEATURE.ANALYTICS,
      FEATURE.BILLING,
      FEATURE.CATALOGUE,
      FEATURE.LICENSE,
      FEATURE.PAYMENTS,
      FEATURE.POLAR,
      FEATURE.PRODUCTS,
    ])
  })

  it("removes only the features asked for when nothing requires them", () => {
    expect(removedFeatures([FEATURE.NEWSLETTER, FEATURE.AFFILIATES])).toStrictEqual([FEATURE.AFFILIATES, FEATURE.NEWSLETTER])
  })
})

describe("isInFootprint", () => {
  it("matches a file against the globs of the removed features only", () => {
    expect(isInFootprint({ features: [FEATURE.COURSES], file: COURSES_PAGE })).toBe(true)
    expect(isInFootprint({ features: [FEATURE.NEWSLETTER], file: COURSES_PAGE })).toBe(false)
    expect(isInFootprint({ features: [FEATURE.COURSES], file: ROUTES_FILE })).toBe(false)
  })
})

describe("removedNames", () => {
  it("collects, by file, the names the removed features own in files they keep", () => {
    expect(removedNames([FEATURE.NEWSLETTER, FEATURE.TEAM])).toStrictEqual(
      new Map([
        [ACCESS_FILE, ["APP_STATEMENTS.newsletter"]],
        [ROUTES_FILE, [FEATURES[FEATURE.NEWSLETTER].names, FEATURES[FEATURE.TEAM].names].flatMap((names) => present(names?.[ROUTES_FILE]))],
      ]),
    )
    expect(removedNames([FEATURE.PAGE_BUILDER])).toStrictEqual(
      new Map([
        [ACCESS_FILE, ["APP_STATEMENTS.page"]],
        [ROUTES_FILE, ["ROUTES.PREVIEW"]],
      ]),
    )
  })
})

describe("removedNamespaces", () => {
  it("is the namespace of each removed message file that no kept locale still has", () => {
    expect(
      removedNamespaces({
        deleted: [
          CONFIRM_MESSAGES,
          "messages/pl-PL/pages.newsletter.confirm.json",
          "messages/en-US/pages.landing.json",
          "src/data/newsletter.json",
        ],
        kept: ["messages/pl-PL/pages.landing.json", "src/data/pages.json"],
      }),
    ).toStrictEqual(new Set(["pages.newsletter.confirm"]))
  })
})

describe("featureRemoval", () => {
  it("keeps the files outside the footprints and prunes what the kept ones name of the removed features", () => {
    const removal = featureRemoval({ features: [FEATURE.NEWSLETTER, FEATURE.TEAM], files: FILES, projectSource: PROJECT })

    expect(removal.removed).toStrictEqual([FEATURE.NEWSLETTER, FEATURE.TEAM])
    expect(removal.kept).toStrictEqual([GENERATED, PAGE, ROUTES_FILE, LANDING_MESSAGES])
    expect(removal.sources).toStrictEqual(
      new Map([
        [
          PAGE,
          'import { ROUTES } from "~/src/routes"\n\nexport const LINKS = [ROUTES.HOME]\nexport const NAMESPACES = ["pages.landing"]\nexport const PAGE = ROUTES.NEWSLETTER.BASE\n',
        ],
        [
          ROUTES_FILE,
          [
            'const ADMIN = "/admin"',
            "",
            "export const ROUTES = {",
            "  ADMIN: {",
            "    INDEX: ADMIN,",
            '    USERS: { ALL: "/admin/users/all" },',
            "  },",
            '  API: { AUTH: { GET_SESSION: "/get-session" } },',
            '  AUTH: { SIGN_IN: "/auth/sign-in" },',
            '  HOME: "/",',
            "} as const",
            "",
            "export const REQUEST_RENDERED_ROUTES: readonly string[] = [ROUTES.ADMIN.INDEX]",
            "",
          ].join("\n"),
        ],
      ]),
    )
    expect(problemLines(removal.problems)).toStrictEqual([
      `${PAGE}:5:21: \`ROUTES.NEWSLETTER\` names what the removed features take away, and no array element, object property, JSX element, test, statement or declaration around it can go with it`,
    ])
  })

  it("keeps no test file the pruning leaves without a test", () => {
    const spec = "src/presentation/components/custom/__test__/probe.component.test.tsx"
    const sources: Readonly<Record<string, string>> = {
      ...SOURCES,
      [spec]:
        'import { expect, it } from "vite-plus/test"\n\nimport { ROUTES } from "~/src/routes"\n\nit("links the newsletter", () => {\n  expect(ROUTES.NEWSLETTER.BASE).toBe("/newsletter")\n})\n',
    }
    const removal = featureRemoval({
      features: [FEATURE.NEWSLETTER],
      files: [...FILES, spec],
      projectSource: { ...PROJECT, read: (file) => present(sources[file]) },
    })

    expect(removal.kept).not.toContain(spec)
    expect(removal.sources.has(spec)).toBe(false)
  })

  it("changes nothing when the kept files name nothing the removed features take away", () => {
    const files = FILES.filter((file) => file !== ROUTES_FILE)

    expect(featureRemoval({ features: [FEATURE.PAGE_BUILDER], files, projectSource: PROJECT })).toMatchObject({
      problems: [],
      sources: new Map(),
    })
  })
})

describe("the feature footprints in src/platform/features/features.ts", () => {
  it.each(Object.entries(FEATURES).flatMap(([feature, { files }]) => files.map((glob) => ({ feature, glob }))))(
    "$feature: $glob matches a file of the project",
    ({ glob }) => {
      expect(globSync(glob)).not.toStrictEqual([])
    },
  )

  it.each(
    Object.values(FEATURE).flatMap((feature) =>
      [...removedNames(removedFeatures([feature]))].map(([file, list]) => ({ feature, file, list })),
    ),
  )("$feature: every name it and the features that require it own in $file is declared there and can be pruned", ({ file, list }) => {
    const { problems } = pruneProject({
      deleted: new Set(),
      generated: new Set(),
      kept: [file],
      names: new Map([[file, list]]),
      namespaces: new Set(),
      read: (path) => readFileSync(path, "utf8"),
    })

    expect(problems).toStrictEqual([])
  })

  it("leaves out every website-only feature in each scenario, which the templates never generate", () => {
    for (const features of Object.values(FEATURE_SCENARIOS)) {
      expect(features).toStrictEqual(expect.arrayContaining([...FEATURE_SCENARIOS[FEATURE_SCENARIO.WEBSITE_ONLY]]))
    }
  })
})

describe("danglingScripts", () => {
  const CHECK = "src/platform/checks/check-content.ts"
  const targets = { isBinary: (name: string) => name === "cn", isGone: (file: string) => file === CHECK }

  it("names each script that runs a deleted file, or runs with bun what is neither a script nor an installed binary", () => {
    const source = JSON.stringify({
      scripts: { check: "bun run lint && bun run check:content", "check:content": `bun ${CHECK}`, generate: "bun run --bun cn build" },
    })

    expect(danglingScripts({ scriptTargets: targets, source })).toStrictEqual([
      `${PACKAGE_FILE}: \`check:content\` names ${CHECK}, which the removed features delete`,
      `${PACKAGE_FILE}: \`check\` runs \`lint\`, which is neither one of its scripts nor an installed binary`,
    ])
  })
})

const read = (file: string): string => readFileSync(file, "utf8")

const deletedIn = (scenario: FeatureScenario): Set<string> =>
  new Set(removedFeatures(FEATURE_SCENARIOS[scenario]).flatMap((feature) => FEATURES[feature].files.flatMap((glob) => globSync(glob))))

const targetsIn = (deleted: ReadonlySet<string>): ScriptTargets => ({
  isBinary: (name) => existsSync(join("node_modules", ".bin", name)),
  isGone: (file) => deleted.has(file),
})

describe("the scripts of package.json in each scenario", () => {
  it.each(Object.values(FEATURE_SCENARIO))("%s: run no deleted file and no script that is gone once pruned", (scenario) => {
    const deleted = deletedIn(scenario)
    const { problems, sources } = pruneProject({
      deleted,
      generated: new Set(),
      kept: [PACKAGE_FILE],
      names: new Map(),
      namespaces: new Set(),
      read,
    })

    expect(problems).toStrictEqual([])

    const pruned = new Map([[PACKAGE_FILE, read(PACKAGE_FILE)], ...sources])
    const source = present(pruned.get(PACKAGE_FILE))

    expect(danglingScripts({ scriptTargets: targetsIn(deleted), source })).toStrictEqual([])
  })

  it("would keep check:content running its deleted script in a site without the content, were they not pruned", () => {
    const deleted = deletedIn(FEATURE_SCENARIO.WITHOUT_CONTENT)

    expect(danglingScripts({ scriptTargets: targetsIn(deleted), source: read(PACKAGE_FILE) })).toContain(
      `${PACKAGE_FILE}: \`check:content\` names src/platform/checks/check-content.ts, which the removed features delete`,
    )
  })
})

const SITE_CHECKS = ["generate:cn", "generate:routes", "fmt", "check:types", "check:i18n"]
const CONFIRM_PAGE = "src/routes/_site._marketing.newsletter.confirm.tsx"
const PAGES_FILE = "src/lib/pages.ts"
const PAGES_SOURCE = `import { ConfirmPage } from "~/src/routes/_site._marketing.newsletter.confirm"\n\nexport const PAGES = ["home", ConfirmPage]\n`
const SITE_CHECK_CALLS = [
  ["run", "generate:cn"],
  ["run", "generate:routes"],
  ["x", "vp", "fmt", PAGES_FILE],
  ["run", "check:types"],
  ["run", "check:i18n"],
]

interface CopiedProject {
  readonly copy: string
  readonly dependencies: string
  readonly files: readonly string[]
  readonly pages: string
}

const featureRepository = ({ scripts = {}, sources = {} }: { scripts?: object; sources?: Readonly<Record<string, string>> }): string => {
  const root = createTrackedDirectory({
    ".gitattributes": `${GENERATED} linguist-generated\n`,
    ".gitignore": "/node_modules/\n",
    [CONFIRM_MESSAGES]: "{}\n",
    [CONFIRM_PAGE]: "export const ConfirmPage = () => null\n",
    [GENERATED]: "export const routeTree = {}\n",
    [LANDING_MESSAGES]: "{}\n",
    [PACKAGE_FILE]: JSON.stringify({ scripts }),
    [PAGES_FILE]: PAGES_SOURCE,
    ...sources,
  })

  mkdirSync(join(root, "node_modules", ".bin"), { recursive: true })
  writeFileSync(join(root, "node_modules", ".bin", "tsc"), "")

  return root
}

const siteChecksPassing = ({ failing = -1 }: { failing?: number } = {}): CopiedProject[] => {
  const copies: CopiedProject[] = []

  vi.mocked(runCommand).mockImplementation(({ cwd }): CommandResult => {
    const copy = String(cwd)

    copies.push({
      copy,
      dependencies: readlinkSync(join(copy, "node_modules")),
      files: [CONFIRM_MESSAGES, CONFIRM_PAGE, LANDING_MESSAGES, PAGES_FILE].filter((file) => existsSync(join(copy, file))),
      pages: readFileSync(join(copy, PAGES_FILE), "utf8"),
    })

    return { status: copies.length - 1 === failing ? 1 : 0, stdout: "" }
  })

  return copies
}

const scenarioLine = ({ problems = 0, pruned = 1, scenario }: { problems?: number; pruned?: number; scenario: FeatureScenario }): string =>
  `check:features ${scenario}: without ${removedFeatures(FEATURE_SCENARIOS[scenario]).join(", ")}; 2 files deleted, ${String(pruned)} files pruned, ${String(problems)} references left that cannot be pruned\n`

describe("checkFeatures", () => {
  afterEach(() => {
    vi.mocked(runCommand).mockReset()
  })

  it("runs the site checks in a copy of the project without each feature of every scenario, and passes", () => {
    const output = captureProgramOutput()
    const root = featureRepository({ scripts: { "check:types": "tsc --noEmit" } })
    const copies = siteChecksPassing()
    withScriptArguments([])

    checkFeatures(root)

    expect(output.stdout()).toBe(
      Object.values(FEATURE_SCENARIO)
        .map((scenario) => scenarioLine({ scenario }))
        .join(""),
    )
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
    expect(vi.mocked(runCommand).mock.calls.map(([{ args, command }]) => ({ args, command }))).toStrictEqual(
      Object.values(FEATURE_SCENARIO).flatMap(() => SITE_CHECK_CALLS.map((args) => ({ args, command: process.execPath }))),
    )
    expect(copies.map(({ dependencies, files, pages }) => ({ dependencies, files, pages }))).toStrictEqual(
      copies.map(() => ({
        dependencies: join(root, "node_modules"),
        files: [LANDING_MESSAGES, PAGES_FILE],
        pages: 'export const PAGES = ["home"]\n',
      })),
    )
    expect(copies.filter(({ copy }) => existsSync(copy))).toStrictEqual([])
  })

  it.each(SITE_CHECKS.map((check, index) => ({ check, index })))(
    "fails the scenario when $check fails in the copy, and runs no later check",
    ({ index }) => {
      const output = captureProgramOutput()
      siteChecksPassing({ failing: index })
      withScriptArguments([FEATURE_SCENARIO.WITHOUT_COURSES])

      checkFeatures(featureRepository({}))

      expect(output.stderr()).toBe(`check:features: the site does not check in ${FEATURE_SCENARIO.WITHOUT_COURSES}\n`)
      expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
      expect(runCommand).toHaveBeenCalledTimes(index + 1)
    },
  )

  it("fails a scenario that leaves references it cannot prune or scripts that run what is gone, after the site checks pass", () => {
    const output = captureProgramOutput()
    siteChecksPassing()
    withScriptArguments([FEATURE_SCENARIO.WEBSITE_ONLY, FEATURE_SCENARIO.WITHOUT_AUTH])

    checkFeatures(
      featureRepository({
        scripts: { check: "bun run lint", confirm: `bun ${CONFIRM_PAGE}`, pages: `bun ${PAGES_FILE}` },
        sources: {
          [PAGE]: `import { ConfirmPage } from "~/src/routes/_site._marketing.newsletter.confirm"\n\nexport const PAGE = ConfirmPage\n`,
        },
      }),
    )

    const problems = [
      `${PAGE}:3:21: \`ConfirmPage\` names what the removed features take away, and no array element, object property, JSX element, test, statement or declaration around it can go with it`,
      `${PACKAGE_FILE}: \`check\` runs \`lint\`, which is neither one of its scripts nor an installed binary`,
    ].join("\n")

    expect(output.stdout()).toBe(
      [FEATURE_SCENARIO.WEBSITE_ONLY, FEATURE_SCENARIO.WITHOUT_AUTH]
        .map((scenario) => scenarioLine({ problems: 1, pruned: 3, scenario }))
        .join(""),
    )
    expect(output.stderr()).toBe(
      `${problems}\n${problems}\ncheck:features: the site does not check in ${FEATURE_SCENARIO.WEBSITE_ONLY}, in ${FEATURE_SCENARIO.WITHOUT_AUTH}\n`,
    )
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
    expect(runCommand).toHaveBeenCalledTimes(SITE_CHECKS.length * 2)
  })

  it("refuses a scenario it does not know", () => {
    withScriptArguments(["without-everything"])

    expect(() => {
      checkFeatures(featureRepository({}))
    }).toThrow("Invalid option")
  })
})
