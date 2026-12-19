import { spawnSync } from "node:child_process"
import { existsSync, globSync, readFileSync, readdirSync, statSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import type { ESTree } from "vite/rolldown/utils"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { BINDING_KIND, type ModuleBinding, analyzeModule } from "~/src/platform/features/module-bindings"
import { PROGRAM_FOLDERS } from "~/src/platform/programs"
import { importClosure, importSpecifiers, resolveImport } from "~/src/platform/testing/lib/import-closure"

import { codeUnitOrder } from "~/src/lib/sort-order"

type Node = ReturnType<typeof analyzeModule>["program"]["body"][number]

const AREAS_FOLDER = "src/areas"

const CODE_FILES = globSync(["src/lib/**/*.{ts,tsx}", "src/modules/_core/utils/*.ts"]).filter((file) => !file.includes("/__test__/"))

const CONSTANTS_FILES = globSync(["src/modules/_core/constants/*.ts", "src/**/*.constants.ts"]).filter(
  (file) => !file.includes("/__test__/"),
)

const INTEGRATIONS_FOLDER = "src/integrations"

const FOLDER_FILES = globSync(["src/integrations/*/*.{ts,tsx}", "src/modules/*/*.{ts,tsx}"]).filter(
  (file) => !file.endsWith(".constants.ts") && !file.endsWith(".config.ts"),
)

const COMPUTED_NODES: ReadonlySet<string> = new Set(["CallExpression", "NewExpression"])

const VENDOR_FOLDERS = readdirSync(INTEGRATIONS_FOLDER, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)

const VENDOR_NAMED_FILES = globSync("src/{data,lib}/*.{ts,tsx}").filter((file) =>
  VENDOR_FOLDERS.some((vendor) => new RegExp(String.raw`^${vendor}(?:[.-]|\.tsx?$)`, "u").test(file.slice(file.lastIndexOf("/") + 1))),
)

const UPPER_SNAKE = /^[A-Z][\dA-Z]*(?:_[\dA-Z]+)*$/u

const FUNCTION_NODES: ReadonlySet<string> = new Set(["ArrowFunctionExpression", "FunctionExpression"])

const ROUTES_FILE = "src/routes.ts"

const NAVIGATION_FILE = "src/data/navigation.ts"

const NAVIGATION_IMPORTS: ReadonlySet<string> = new Set(["lucide-react", "~/src/data/navigation.constants", "~/src/routes"])

const DATA_FOLDER = "src/data"

const DATA_FILES = globSync(`${DATA_FOLDER}/*.ts`)

const DATA_MODULES = import.meta.glob<Readonly<Record<string, unknown>>>("../data/*.ts", { eager: true })

const ZOD = "zod"

const DATA_SPECIFIER = /^(?:~\/|(?:\.\.?\/)+)src\/data\//u

const PRESENTATION_FOLDER = "src/presentation/"

const PRESENTATION_IMPORT = /^(?:~\/|(?:\.\.\/)+)src\/presentation\/|^lucide-react$/u

const TOOLING_FOLDERS = ["e2e/", ...PROGRAM_FOLDERS.map((folder) => `${folder}/`)]

const UNIT_TEST_FOLDER = "/__test__/"

const CUSTOM_COMPONENT_FILES = globSync("src/presentation/components/custom/**/*.tsx")
  .filter((file) => !file.includes(UNIT_TEST_FOLDER))
  .toSorted(codeUnitOrder)

const COMPONENT_NAME = /^[A-Z](?=.*[a-z])/u

const COLUMNS_FILE = "-columns.tsx"

const COLUMN_HOOK = /^use[A-Z]/u

const COMPONENT_HELPERS_PENDING: ReadonlySet<string> = new Set([
  "src/presentation/components/custom/admin/admin-command-palette.tsx",
  "src/presentation/components/custom/admin/admin-sidebar.tsx",
  "src/presentation/components/custom/admin/analytics/sales-funnel.tsx",
  "src/presentation/components/custom/admin/blog/blog-post-columns.tsx",
  "src/presentation/components/custom/admin/blog/post-body-editor.tsx",
  "src/presentation/components/custom/admin/blog/post-editor.tsx",
  "src/presentation/components/custom/admin/blog/post-publish-status.tsx",
  "src/presentation/components/custom/admin/business-profile-card.tsx",
  "src/presentation/components/custom/admin/courses/course-cover-card.tsx",
  "src/presentation/components/custom/admin/courses/course-fields.tsx",
  "src/presentation/components/custom/admin/courses/course-form.tsx",
  "src/presentation/components/custom/admin/courses/curriculum-editor.tsx",
  "src/presentation/components/custom/admin/courses/file-attachment-dialog.tsx",
  "src/presentation/components/custom/admin/courses/import-courses-dialog.tsx",
  "src/presentation/components/custom/admin/courses/lesson-dialog.tsx",
  "src/presentation/components/custom/admin/courses/lesson-form.tsx",
  "src/presentation/components/custom/admin/courses/lesson-video.tsx",
  "src/presentation/components/custom/admin/courses/video-picker-dialog.tsx",
  "src/presentation/components/custom/admin/dashboard/stats.tsx",
  "src/presentation/components/custom/admin/newsletter/newsletter-issue-form.tsx",
  "src/presentation/components/custom/admin/payments/customer-columns.tsx",
  "src/presentation/components/custom/admin/payments/order-columns.tsx",
  "src/presentation/components/custom/admin/payments/refund-order-dialog.tsx",
  "src/presentation/components/custom/admin/products/polar-discount-dialog.tsx",
  "src/presentation/components/custom/admin/products/polar-product-columns.tsx",
  "src/presentation/components/custom/admin/products/polar-product-dialog.tsx",
  "src/presentation/components/custom/admin/users/audit-log-columns.tsx",
  "src/presentation/components/custom/app/app-command-palette.tsx",
  "src/presentation/components/custom/app/license-card.tsx",
  "src/presentation/components/custom/app/license-overview.tsx",
  "src/presentation/components/custom/app/license-pending.tsx",
  "src/presentation/components/custom/app/license-summary.tsx",
  "src/presentation/components/custom/app/quick-start.tsx",
  "src/presentation/components/custom/app/support-perks.tsx",
  "src/presentation/components/custom/auth/email-suggestion.tsx",
  "src/presentation/components/custom/auth/oauth-buttons.tsx",
  "src/presentation/components/custom/auth/sign-up-form.tsx",
  "src/presentation/components/custom/auth/sign-up-intro-pending.tsx",
  "src/presentation/components/custom/auth/verify-email-form.tsx",
  "src/presentation/components/custom/back-to-top.tsx",
  "src/presentation/components/custom/billing/billing-pending.tsx",
  "src/presentation/components/custom/billing/recent-orders.tsx",
  "src/presentation/components/custom/blog-content.tsx",
  "src/presentation/components/custom/blog/compared-posts.tsx",
  "src/presentation/components/custom/blog/post-archive.tsx",
  "src/presentation/components/custom/blog/post-facts.tsx",
  "src/presentation/components/custom/blog/post-meta.tsx",
  "src/presentation/components/custom/blog/post-share.tsx",
  "src/presentation/components/custom/changelog-page.tsx",
  "src/presentation/components/custom/changelog-pager.tsx",
  "src/presentation/components/custom/cli-roadmap.tsx",
  "src/presentation/components/custom/command-palette.tsx",
  "src/presentation/components/custom/courses/continue-learning.tsx",
  "src/presentation/components/custom/courses/course-commands.tsx",
  "src/presentation/components/custom/courses/courses-pending.tsx",
  "src/presentation/components/custom/courses/curriculum.tsx",
  "src/presentation/components/custom/courses/locked-lesson.tsx",
  "src/presentation/components/custom/data-grid-column-menu.tsx",
  "src/presentation/components/custom/data-grid-filter.tsx",
  "src/presentation/components/custom/data-grid-table.tsx",
  "src/presentation/components/custom/data-grid-toolbar.tsx",
  "src/presentation/components/custom/data-grid.tsx",
  "src/presentation/components/custom/docs-content.tsx",
  "src/presentation/components/custom/docs-framework.tsx",
  "src/presentation/components/custom/docs-map.tsx",
  "src/presentation/components/custom/docs-page-actions.tsx",
  "src/presentation/components/custom/docs-search-dialog.tsx",
  "src/presentation/components/custom/document-head.tsx",
  "src/presentation/components/custom/feature-check.tsx",
  "src/presentation/components/custom/keyboard-shortcuts.tsx",
  "src/presentation/components/custom/landing-page/components/cli-configurator.tsx",
  "src/presentation/components/custom/landing-page/components/concept-loop.tsx",
  "src/presentation/components/custom/landing-page/components/course-showcase.tsx",
  "src/presentation/components/custom/landing-page/components/reveal.tsx",
  "src/presentation/components/custom/landing-page/sections/cli-section.tsx",
  "src/presentation/components/custom/landing-page/sections/landing-sections.tsx",
  "src/presentation/components/custom/landing-page/sections/notes-section.tsx",
  "src/presentation/components/custom/locale/locale-suggestion.tsx",
  "src/presentation/components/custom/mdx-heading.tsx",
  "src/presentation/components/custom/mobile-menu.tsx",
  "src/presentation/components/custom/navigation.tsx",
  "src/presentation/components/custom/offline-banner.tsx",
  "src/presentation/components/custom/preferences-card.tsx",
  "src/presentation/components/custom/pricing.tsx",
  "src/presentation/components/custom/repository-fact.tsx",
  "src/presentation/components/custom/settings/password-card.tsx",
  "src/presentation/components/custom/settings/session-row.tsx",
  "src/presentation/components/custom/settings/settings-pending.tsx",
  "src/presentation/components/custom/settings/settings-tabs.tsx",
  "src/presentation/components/custom/settings/two-factor-qr-code.tsx",
  "src/presentation/components/custom/settings/two-factor-verify-step.tsx",
  "src/presentation/components/custom/skill-file.tsx",
  "src/presentation/components/custom/table-of-contents.tsx",
])

const TAILWIND_UTILITIES = [
  "bg",
  "block",
  "border",
  "col-span",
  "flex",
  "font",
  "gap",
  "grid",
  "h",
  "hidden",
  "inline-flex",
  "items",
  "justify",
  "m",
  "max-h",
  "max-w",
  "mb",
  "min-h",
  "min-w",
  "ml",
  "mr",
  "mt",
  "mx",
  "my",
  "overflow",
  "p",
  "pb",
  "pl",
  "pr",
  "pt",
  "px",
  "py",
  "ring",
  "shadow",
  "space-x",
  "space-y",
  "text",
  "w",
] as const

const READER_FILES = globSync(["{e2e,remotion/src,scripts,src}/**/*.{ts,tsx}", "*.config.ts"]).filter(
  (file) => !file.endsWith(".d.ts") && !file.includes(UNIT_TEST_FOLDER) && statSync(file).isFile(),
)

const DATA_IMPORTS = READER_FILES.map((file) => ({
  file,
  imports: importSpecifiers(file)
    .filter((specifier) => DATA_SPECIFIER.test(specifier))
    .map((specifier) => resolveImport({ file, specifier })),
}))

const readersOf = (dataFile: string): string[] =>
  DATA_IMPORTS.filter(({ file, imports }) => file !== dataFile && imports.includes(dataFile)).map(({ file }) => file)

const stringsOf = (node: object): string[] => {
  const own = "value" in node && typeof node.value === "string" ? [node.value] : []
  const cooked = "cooked" in node && typeof node.cooked === "string" ? [node.cooked] : []

  return [...own, ...cooked, ...childNodesOf(node).flatMap((child) => stringsOf(child))]
}

const isUtility = (token: string): boolean => {
  const utility = token.slice(token.lastIndexOf(":") + 1).replace(/^-/u, "")

  return TAILWIND_UTILITIES.some((name) => utility === name || utility.startsWith(`${name}-`))
}

const isClassList = (text: string): boolean => text.split(/\s+/u).filter((token) => isUtility(token)).length > 1

const COMPONENT_FILES = globSync("src/{presentation,routes}/**/*.tsx").filter((file) => !file.includes("/__test__/"))

const LAZY_LOADERS = [
  { name: "lazyRouteComponent", source: "@tanstack/react-router" },
  { name: "lazy", source: "react" },
] as const

const CONTROL_PACKAGES = [
  "@tanstack/react-form",
  "@tanstack/react-router",
  "@tanstack/react-table",
  "@videojs/react",
  "react-aria-components",
]

const isLazyLoader = (binding: ModuleBinding): boolean =>
  binding.kind === BINDING_KIND.IMPORT && LAZY_LOADERS.some(({ name, source }) => binding.source === source && binding.path.includes(name))

const isControlPackage = (specifier: string): boolean =>
  CONTROL_PACKAGES.some((control) => specifier === control || specifier.startsWith(`${control}/`))

const lazyModulesOf = (file: string): string[] => {
  const { bindings, imports } = analyzeModule({ file, source: readFileSync(file, "utf8") })

  return bindings.some((binding) => isLazyLoader(binding)) ? imports.map(({ source }) => resolveImport({ file, specifier: source })) : []
}

const BARRELS = "{e2e,remotion/src,scripts,src}/**/*.entries.ts"

const TYPES_FOLDER = "src/types"

const DECLARATION_FILES = spawnSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), ["ls-files", "-z", "*.d.ts"], { encoding: "utf8" })
  .stdout.split("\0")
  .filter((file) => file.length > 0)

const childNodesOf = (node: object): object[] =>
  Object.values(node).flatMap((value: unknown) => {
    if (Array.isArray(value)) {
      return value.filter((item): item is object => typeof item === "object" && item !== null && "type" in item)
    }

    return typeof value === "object" && value !== null && "type" in value ? [value] : []
  })

interface ExportedValue {
  readonly kind: string
  readonly name: string
}

const exportedValuesOf = (file: string): ExportedValue[] =>
  analyzeModule({ file, source: readFileSync(file, "utf8") }).program.body.flatMap((statement: Node) => {
    if (statement.type !== "ExportNamedDeclaration" || statement.declaration === null) {
      return []
    }

    const { declaration } = statement
    if (declaration.type === "VariableDeclaration") {
      return declaration.declarations.flatMap((declarator) =>
        declarator.id.type === "Identifier" ? [{ kind: declarator.init?.type ?? "", name: declarator.id.name }] : [],
      )
    }

    if (declaration.type === "FunctionDeclaration" || declaration.type === "ClassDeclaration") {
      return [{ kind: declaration.type, name: declaration.id?.name ?? "" }]
    }

    return []
  })

const isCodeExport = ({ kind }: ExportedValue): boolean =>
  kind === "FunctionDeclaration" || kind === "ClassDeclaration" || FUNCTION_NODES.has(kind)

const unwrapped = (node: ESTree.Expression | null): ESTree.Expression | null => {
  if (node !== null && (node.type === "TSAsExpression" || node.type === "TSSatisfiesExpression")) {
    return unwrapped(node.expression)
  }

  return node
}

const functionsDeclaredBy = (statement: Node): string[] => {
  const declaration = statement.type === "ExportNamedDeclaration" ? statement.declaration : statement
  if (declaration?.type === "FunctionDeclaration") {
    return [declaration.id?.name ?? ""]
  }

  if (declaration?.type === "VariableDeclaration") {
    return declaration.declarations.flatMap((declarator) =>
      declarator.id.type === "Identifier" && FUNCTION_NODES.has(unwrapped(declarator.init)?.type ?? "") ? [declarator.id.name] : [],
    )
  }

  return []
}

const helpersOf = (file: string): string[] =>
  analyzeModule({ file, source: readFileSync(file, "utf8") })
    .program.body.flatMap((statement: Node) => functionsDeclaredBy(statement))
    .filter((name) => !COMPONENT_NAME.test(name) && !(file.endsWith(COLUMNS_FILE) && COLUMN_HOOK.test(name)))

const importsOf = (file: string): string[] => {
  const { imports, program } = analyzeModule({ file, source: readFileSync(file, "utf8") })
  const statements = program.body.flatMap((statement) => {
    if (statement.type === "ImportDeclaration" || statement.type === "ExportAllDeclaration") {
      return [statement.source.value]
    }

    return statement.type === "ExportNamedDeclaration" && statement.source !== null ? [statement.source.value] : []
  })

  return [...new Set([...statements, ...imports.map(({ source }) => source)])].toSorted(codeUnitOrder)
}

describe("the source layout", () => {
  it(`keeps ${ROUTES_FILE} free of imports, so every runtime can load the paths`, () => {
    expect(importsOf(ROUTES_FILE)).toStrictEqual([])
  })

  it(`lets ${NAVIGATION_FILE} import only what the Remotion project can load`, () => {
    expect(importsOf(NAVIGATION_FILE).filter((source) => !NAVIGATION_IMPORTS.has(source))).toStrictEqual([])
  })

  it(`has no ${AREAS_FOLDER}, because each list lives in the file that renders or runs it`, () => {
    expect(existsSync(AREAS_FOLDER)).toBe(false)
  })

  it("loads lazily only what takes no press, so the router fetches every control of a page before React hydrates it", () => {
    const lazyModules = COMPONENT_FILES.flatMap((file) => lazyModulesOf(file))

    expect(lazyModules.length).toBeGreaterThan(0)
    expect(
      importClosure(lazyModules).filter((file) => importSpecifiers(file).some((specifier) => isControlPackage(specifier))),
    ).toStrictEqual([])
  })

  it("has no *.entries.ts barrel, because each list imports its elements from the files that declare them", () => {
    expect(globSync(BARRELS)).toStrictEqual([])
  })

  it(`keeps every hand-written declaration file in ${TYPES_FOLDER}, so one folder holds what the code adds to global and package types`, () => {
    expect(DECLARATION_FILES).toContain(`${TYPES_FOLDER}/vite-env.d.ts`)
    expect(DECLARATION_FILES.filter((file) => !file.startsWith(`${TYPES_FOLDER}/`))).toStrictEqual([])
  })

  it("exports no constant from src/lib or src/modules/_core/utils, whose files export code; a constant, written or computed, lives in a constants file", () => {
    expect(
      CODE_FILES.flatMap((file) =>
        exportedValuesOf(file)
          .filter((value) => UPPER_SNAKE.test(value.name) && !isCodeExport(value))
          .map(({ name }) => `${file}: ${name}`),
      ),
    ).toStrictEqual([])
  })

  it("exports only constants and types from a constants file; its functions live in utils", () => {
    expect(
      CONSTANTS_FILES.flatMap((file) =>
        exportedValuesOf(file)
          .filter((value) => isCodeExport(value))
          .map(({ name }) => `${file}: ${name}`),
      ),
    ).toStrictEqual([])
  })

  it("keeps the written constants of an integration or a module in its .constants.ts file, never in a concern file of their own", () => {
    expect(
      FOLDER_FILES.filter((file) => {
        const values = exportedValuesOf(file)

        return (
          values.length > 0 &&
          values.every((value) => UPPER_SNAKE.test(value.name) && !isCodeExport(value) && !COMPUTED_NODES.has(value.kind))
        )
      }),
    ).toStrictEqual([])
  })

  it(`keeps a vendor's code in its folder of ${INTEGRATIONS_FOLDER}, never in src/lib or src/data under the vendor's name`, () => {
    expect(VENDOR_NAMED_FILES).toStrictEqual([])
  })

  it(`keeps only data in ${DATA_FOLDER}: no exported function and no ${ZOD} import`, () => {
    const functions = Object.entries(DATA_MODULES).flatMap(([file, exports]) =>
      Object.entries(exports).flatMap(([name, value]) => (typeof value === "function" ? [`${file}: ${name}`] : [])),
    )

    expect(Object.keys(DATA_MODULES)).toHaveLength(DATA_FILES.length)
    expect(functions).toStrictEqual([])
    expect(DATA_FILES.filter((file) => importsOf(file).includes(ZOD))).toStrictEqual([])
  })

  it(`keeps no class list in ${DATA_FOLDER}, and imports nothing from src/presentation or lucide-react but ${NAVIGATION_FILE}'s icons: how a value looks lives beside the component that renders it`, () => {
    const classLists = DATA_FILES.flatMap((file) =>
      stringsOf(analyzeModule({ file, source: readFileSync(file, "utf8") }).program).flatMap((text) =>
        isClassList(text) ? [`${file}: ${text}`] : [],
      ),
    )
    const presentationImports = DATA_FILES.filter((file) => file !== NAVIGATION_FILE).flatMap((file) =>
      importsOf(file).flatMap((specifier) => (PRESENTATION_IMPORT.test(specifier) ? [`${file}: ${specifier}`] : [])),
    )

    expect(classLists).toStrictEqual([])
    expect(presentationImports).toStrictEqual([])
  })

  it(`keeps in ${DATA_FOLDER} only values that more than one module reads, outside src/presentation and outside the tooling`, () => {
    const readers = DATA_FILES.map((file) => ({ file, readers: readersOf(file) }))

    expect(readers.filter(({ readers: files }) => files.length < 2).map(({ file }) => file)).toStrictEqual([])
    expect(
      readers.filter(({ readers: files }) => files.every((reader) => reader.startsWith(PRESENTATION_FOLDER))).map(({ file }) => file),
    ).toStrictEqual([])
    expect(
      readers
        .filter(({ readers: files }) => files.every((reader) => TOOLING_FOLDERS.some((folder) => reader.startsWith(folder))))
        .map(({ file }) => file),
    ).toStrictEqual([])
  })
  it("keeps every function but the component out of a component file, so a helper lives in src/lib, a utils file or src/hooks and nowhere else", () => {
    const withHelpers = CUSTOM_COMPONENT_FILES.flatMap((file) => {
      const helpers = helpersOf(file)

      return helpers.length > 0 ? [{ file, helpers }] : []
    })

    expect(
      withHelpers.filter(({ file }) => !COMPONENT_HELPERS_PENDING.has(file)).map(({ file, helpers }) => `${file}: ${helpers.join(", ")}`),
    ).toStrictEqual([])
    expect([...COMPONENT_HELPERS_PENDING].filter((file) => !withHelpers.some((entry) => entry.file === file))).toStrictEqual([])
  })
})
