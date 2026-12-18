import { existsSync, globSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import {
  type ScriptTargets,
  danglingScripts,
  featureRemoval,
  isInFootprint,
  problemLines,
  removedFeatures,
  removedNames,
  removedNamespaces,
} from "~/src/platform/checks/check-features"
import { FEATURE, FEATURES, FEATURE_SCENARIO, FEATURE_SCENARIOS, type FeatureScenario } from "~/src/platform/features/features"
import { pruneProject } from "~/src/platform/features/prune-references"
import { PACKAGE_FILE } from "~/src/platform/features/prune-scripts"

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
        [ROUTES_FILE, [FEATURES[FEATURE.NEWSLETTER].names, FEATURES[FEATURE.TEAM].names].flatMap((names) => names?.[ROUTES_FILE] ?? [])],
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
      projectSource: { ...PROJECT, read: (file) => sources[file] ?? "" },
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
      expect(features).toEqual(expect.arrayContaining([...FEATURE_SCENARIOS[FEATURE_SCENARIO.WEBSITE_ONLY]]))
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
    expect(danglingScripts({ scriptTargets: targetsIn(deleted), source: sources.get(PACKAGE_FILE) ?? read(PACKAGE_FILE) })).toStrictEqual(
      [],
    )
  })

  it("would keep check:content running its deleted script in a site without the content, were they not pruned", () => {
    const deleted = deletedIn(FEATURE_SCENARIO.WITHOUT_CONTENT)

    expect(danglingScripts({ scriptTargets: targetsIn(deleted), source: read(PACKAGE_FILE) })).toContain(
      `${PACKAGE_FILE}: \`check:content\` names src/platform/checks/check-content.ts, which the removed features delete`,
    )
  })
})
