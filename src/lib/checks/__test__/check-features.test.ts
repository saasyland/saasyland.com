import { existsSync, globSync, mkdirSync, readFileSync, readlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { OPTIONAL_FEATURE } from "~/src/modules/_core/constants/optional-feature"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Checks } from "~/src/modules/_core/types/checks"
import type { OptionalFeature } from "~/src/modules/_core/types/optional-feature"
import type { Programs } from "~/src/modules/_core/types/programs"

import {
  checkFeatures,
  danglingScripts,
  featureRemoval,
  isInFootprint,
  problemLines,
  removedFeatures,
  removedNames,
  removedNamespaces,
} from "~/src/lib/checks/check-features"
import { jsonFileText } from "~/src/lib/encoding/json-file"
import { pruneProject } from "~/src/lib/features/prune-references"
import { runCommand } from "~/src/lib/programs/executables"
import { createTrackedDirectory } from "~/src/lib/testing/lib/content-directory"
import { present } from "~/src/lib/testing/lib/present"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => ({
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
    "export const ROUTE_IDS = {",
    '  APP: { INDEX: "/app/" },',
    '  NEWSLETTER: { CONFIRM: "/_site/newsletter/confirm" },',
    "} as const",
    "",
    "export const REQUEST_RENDERED_ROUTES: readonly string[] = [ROUTES.ADMIN.INDEX, ROUTES.NEWSLETTER.BASE]",
    "",
  ].join("\n"),
}
const FILES = [GENERATED, PAGE, ROUTES_FILE, CONFIRM_MESSAGES, LANDING_MESSAGES]
const PROJECT = { generated: new Set([GENERATED]), read: (file: string): string => SOURCES[file] ?? "" }

describe(removedFeatures, () => {
  it("removes every feature that requires a removed one, directly or through another, and sorts them", () => {
    expect(removedFeatures([OPTIONAL_FEATURE.NAME.LEGAL])).toStrictEqual([
      OPTIONAL_FEATURE.NAME.ANALYTICS,
      OPTIONAL_FEATURE.NAME.CATALOGUE,
      OPTIONAL_FEATURE.NAME.LEGAL,
      OPTIONAL_FEATURE.NAME.LICENSE,
    ])
    expect(removedFeatures([OPTIONAL_FEATURE.NAME.POLAR])).toStrictEqual([
      OPTIONAL_FEATURE.NAME.ANALYTICS,
      OPTIONAL_FEATURE.NAME.BILLING,
      OPTIONAL_FEATURE.NAME.CATALOGUE,
      OPTIONAL_FEATURE.NAME.LICENSE,
      OPTIONAL_FEATURE.NAME.PAYMENTS,
      OPTIONAL_FEATURE.NAME.POLAR,
      OPTIONAL_FEATURE.NAME.PRODUCTS,
    ])
  })

  it("removes only the features asked for when nothing requires them", () => {
    expect(removedFeatures([OPTIONAL_FEATURE.NAME.NEWSLETTER, OPTIONAL_FEATURE.NAME.AFFILIATES])).toStrictEqual([
      OPTIONAL_FEATURE.NAME.AFFILIATES,
      OPTIONAL_FEATURE.NAME.NEWSLETTER,
    ])
  })
})

describe(isInFootprint, () => {
  it("matches a file against the globs of the removed features only", () => {
    expect(isInFootprint({ features: [OPTIONAL_FEATURE.NAME.COURSES], file: COURSES_PAGE })).toBe(true)
    expect(isInFootprint({ features: [OPTIONAL_FEATURE.NAME.NEWSLETTER], file: COURSES_PAGE })).toBe(false)
    expect(isInFootprint({ features: [OPTIONAL_FEATURE.NAME.COURSES], file: ROUTES_FILE })).toBe(false)
  })
})

describe(removedNames, () => {
  it("collects, by file, the names the removed features own in files they keep", () => {
    expect(removedNames([OPTIONAL_FEATURE.NAME.NEWSLETTER, OPTIONAL_FEATURE.NAME.TEAM])).toStrictEqual(
      new Map([
        [ACCESS_FILE, ["APP_STATEMENTS.newsletter"]],
        [
          ROUTES_FILE,
          [OPTIONAL_FEATURE.LIST[OPTIONAL_FEATURE.NAME.NEWSLETTER].names, OPTIONAL_FEATURE.LIST[OPTIONAL_FEATURE.NAME.TEAM].names].flatMap(
            (names) => present(names[ROUTES_FILE]),
          ),
        ],
      ]),
    )
    expect(removedNames([OPTIONAL_FEATURE.NAME.PAGE_BUILDER])).toStrictEqual(
      new Map([
        [ACCESS_FILE, ["APP_STATEMENTS.page"]],
        [ROUTES_FILE, ["ROUTES.PREVIEW"]],
      ]),
    )
  })
})

describe(removedNamespaces, () => {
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
    ).toStrictEqual(new Set([NAMESPACES.PAGES.NEWSLETTER.CONFIRM]))
  })
})

describe(featureRemoval, () => {
  it("keeps the files outside the footprints and prunes what the kept ones name of the removed features", () => {
    const removal = featureRemoval({
      features: [OPTIONAL_FEATURE.NAME.NEWSLETTER, OPTIONAL_FEATURE.NAME.TEAM],
      files: FILES,
      projectSource: PROJECT,
    })

    expect(removal.removed).toStrictEqual([OPTIONAL_FEATURE.NAME.NEWSLETTER, OPTIONAL_FEATURE.NAME.TEAM])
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
            "export const ROUTE_IDS = {",
            '  APP: { INDEX: "/app/" },',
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
      features: [OPTIONAL_FEATURE.NAME.NEWSLETTER],
      files: [...FILES, spec],
      projectSource: { ...PROJECT, read: (file) => present(sources[file]) },
    })

    expect(removal.kept).not.toContain(spec)
    expect(removal.sources.has(spec)).toBe(false)
  })

  it("changes nothing when the kept files name nothing the removed features take away", () => {
    const files = FILES.filter((file) => file !== ROUTES_FILE)

    expect(featureRemoval({ features: [OPTIONAL_FEATURE.NAME.PAGE_BUILDER], files, projectSource: PROJECT })).toMatchObject({
      problems: [],
      sources: new Map(),
    })
  })
})

describe("the feature footprints in src/modules/_core/constants/optional-feature.ts", () => {
  it.each(Object.entries(OPTIONAL_FEATURE.LIST).flatMap(([feature, { files }]) => files.map((glob) => ({ feature, glob }))))(
    "$feature: $glob matches a file of the project",
    ({ glob }) => {
      expect(globSync(glob)).not.toStrictEqual([])
    },
  )

  it.each(
    Object.values(OPTIONAL_FEATURE.NAME).flatMap((feature) =>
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
    for (const features of Object.values(OPTIONAL_FEATURE.SCENARIO_FEATURES)) {
      expect(features).toStrictEqual(
        expect.arrayContaining([...OPTIONAL_FEATURE.SCENARIO_FEATURES[OPTIONAL_FEATURE.SCENARIO.WEBSITE_ONLY]]),
      )
    }
  })
})

describe(danglingScripts, () => {
  const CHECK = "src/lib/checks/check-content.ts"
  const targets = { isBinary: (name: string) => name === "cn", isGone: (file: string) => file === CHECK }

  it("names each script that runs a deleted file, or runs with bun what is neither a script nor an installed binary", () => {
    const source = jsonFileText({
      scripts: { check: "bun run lint && bun run check:content", "check:content": `bun ${CHECK}`, generate: "bun run --bun cn build" },
    })

    expect(danglingScripts({ scriptTargets: targets, source })).toStrictEqual([
      `${DEPENDENCIES.FILE.PACKAGE_JSON}: \`check:content\` names ${CHECK}, which the removed features delete`,
      `${DEPENDENCIES.FILE.PACKAGE_JSON}: \`check\` runs \`lint\`, which is neither one of its scripts nor an installed binary`,
    ])
  })
})

const read = (file: string): string => readFileSync(file, "utf8")

const deletedIn = (scenario: OptionalFeature["scenario"]): Set<string> =>
  new Set(
    removedFeatures(OPTIONAL_FEATURE.SCENARIO_FEATURES[scenario]).flatMap((feature) =>
      OPTIONAL_FEATURE.LIST[feature].files.flatMap((glob) => globSync(glob)),
    ),
  )

const targetsIn = (deleted: ReadonlySet<string>): Checks["scriptTargets"] => ({
  isBinary: (name) => existsSync(join("node_modules", ".bin", name)),
  isGone: (file) => deleted.has(file),
})

describe("the scripts of package.json in each scenario", () => {
  it.each(Object.values(OPTIONAL_FEATURE.SCENARIO))("%s: run no deleted file and no script that is gone once pruned", (scenario) => {
    const deleted = deletedIn(scenario)
    const { problems, sources } = pruneProject({
      deleted,
      generated: new Set(),
      kept: [DEPENDENCIES.FILE.PACKAGE_JSON],
      names: new Map(),
      namespaces: new Set(),
      read,
    })

    expect(problems).toStrictEqual([])

    const pruned = new Map([[DEPENDENCIES.FILE.PACKAGE_JSON, read(DEPENDENCIES.FILE.PACKAGE_JSON)], ...sources])
    const source = present(pruned.get(DEPENDENCIES.FILE.PACKAGE_JSON))

    expect(danglingScripts({ scriptTargets: targetsIn(deleted), source })).toStrictEqual([])
  })

  it("would keep check:content running its deleted script in a site without the content, were they not pruned", () => {
    const deleted = deletedIn(OPTIONAL_FEATURE.SCENARIO.WITHOUT_CONTENT)

    expect(danglingScripts({ scriptTargets: targetsIn(deleted), source: read(DEPENDENCIES.FILE.PACKAGE_JSON) })).toContain(
      `${DEPENDENCIES.FILE.PACKAGE_JSON}: \`check:content\` names src/lib/checks/check-content.ts, which the removed features delete`,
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
    [DEPENDENCIES.FILE.PACKAGE_JSON]: { scripts },
    [PAGES_FILE]: PAGES_SOURCE,
    ...sources,
  })

  mkdirSync(join(root, "node_modules", ".bin"), { recursive: true })
  writeFileSync(join(root, "node_modules", ".bin", "tsc"), "")

  return root
}

const siteChecksPassing = ({ failing = -1 }: { failing?: number } = {}): CopiedProject[] => {
  const copies: CopiedProject[] = []

  vi.mocked(runCommand).mockImplementation(({ cwd }): Programs["commandResult"] => {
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

const scenarioLine = ({
  problems = 0,
  pruned = 1,
  scenario,
}: {
  problems?: number
  pruned?: number
  scenario: OptionalFeature["scenario"]
}): string =>
  `check:features ${scenario}: without ${removedFeatures(OPTIONAL_FEATURE.SCENARIO_FEATURES[scenario]).join(", ")}; 2 files deleted, ${pruned} files pruned, ${problems} references left that cannot be pruned\n`

describe(checkFeatures, () => {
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
      Object.values(OPTIONAL_FEATURE.SCENARIO)
        .map((scenario) => scenarioLine({ scenario }))
        .join(""),
    )
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
    expect(vi.mocked(runCommand).mock.calls.map(([{ args, command }]) => ({ args, command }))).toStrictEqual(
      Object.values(OPTIONAL_FEATURE.SCENARIO).flatMap(() => SITE_CHECK_CALLS.map((args) => ({ args, command: process.execPath }))),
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
      withScriptArguments([OPTIONAL_FEATURE.SCENARIO.WITHOUT_COURSES])

      checkFeatures(featureRepository({}))

      expect(output.stderr()).toBe(`check:features: the site does not check in ${OPTIONAL_FEATURE.SCENARIO.WITHOUT_COURSES}\n`)
      expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
      expect(runCommand).toHaveBeenCalledTimes(index + 1)
    },
  )

  it("fails a scenario that leaves references it cannot prune or scripts that run what is gone, after the site checks pass", () => {
    const output = captureProgramOutput()
    siteChecksPassing()
    withScriptArguments([OPTIONAL_FEATURE.SCENARIO.WEBSITE_ONLY, OPTIONAL_FEATURE.SCENARIO.WITHOUT_AUTH])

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
      `${DEPENDENCIES.FILE.PACKAGE_JSON}: \`check\` runs \`lint\`, which is neither one of its scripts nor an installed binary`,
    ].join("\n")

    expect(output.stdout()).toBe(
      [OPTIONAL_FEATURE.SCENARIO.WEBSITE_ONLY, OPTIONAL_FEATURE.SCENARIO.WITHOUT_AUTH]
        .map((scenario) => scenarioLine({ problems: 1, pruned: 3, scenario }))
        .join(""),
    )
    expect(output.stderr()).toBe(
      `${problems}\n${problems}\ncheck:features: the site does not check in ${OPTIONAL_FEATURE.SCENARIO.WEBSITE_ONLY}, in ${OPTIONAL_FEATURE.SCENARIO.WITHOUT_AUTH}\n`,
    )
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
    expect(runCommand).toHaveBeenCalledTimes(SITE_CHECKS.length * 2)
  })

  it("refuses a scenario it does not know", () => {
    withScriptArguments(["without-everything"])

    expect(() => {
      checkFeatures(featureRepository({}))
    }).toThrow("Invalid option")
  })
})
