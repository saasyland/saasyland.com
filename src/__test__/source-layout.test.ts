import { spawnSync } from "node:child_process"
import { existsSync, globSync, readFileSync, readdirSync } from "node:fs"
import { basename, dirname, extname } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import type { ESTree } from "vite/rolldown/utils"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"
import type { SyntaxTree } from "~/src/modules/_core/types/syntax-tree"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { analyzeModule, childNodes } from "~/src/lib/features/module-bindings"
import { systemExecutable } from "~/src/lib/programs/executables"
import { importClosure, importSpecifiers, resolveImport, shippedFiles } from "~/src/lib/testing/lib/import-closure"

type Node = ReturnType<typeof analyzeModule>["program"]["body"][number]

const CORE_CONSTANTS_FOLDER = "src/modules/_core/constants"

const CORE_CONSTANTS_FILES = globSync(`${CORE_CONSTANTS_FOLDER}/*.ts`)

const CORE_CONSTANTS_MODULES = import.meta.glob<Readonly<Record<string, object>>>("../modules/_core/constants/*.ts", { eager: true })

const CONSTANTS_FILES = globSync(["src/modules/_core/constants/*.ts", "src/**/*.constants.ts"]).filter(
  (file) => !file.includes("/__test__/"),
)

const INTEGRATIONS_FOLDER = "src/integrations"

const AUTH_PLUGIN_FILES = `${INTEGRATIONS_FOLDER}/better-auth/auth.plugins.*.ts`

const LIST_FILES: ReadonlySet<string> = new Set([
  "src/integrations/better-auth/auth.access.ts",
  "src/integrations/polar/polar.boot.ts",
  "src/integrations/use-intl/i18n.namespaces.ts",
])

const FOLDER_FILES = globSync(["src/integrations/*/*.{ts,tsx}", "src/modules/[!_]*/{,use-cases/}*.{ts,tsx}"])
  .filter((file) => !file.endsWith(".constants.ts") && !file.endsWith(".config.ts"))
  .filter((file) => !LIST_FILES.has(file))

const COMPUTED_NODES: ReadonlySet<string> = new Set([
  "ArrowFunctionExpression",
  "CallExpression",
  "FunctionExpression",
  "JSXElement",
  "MetaProperty",
  "NewExpression",
])

const VENDOR_FOLDERS = readdirSync(INTEGRATIONS_FOLDER, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)

const VENDOR_NAMED_FILES = globSync("src/lib/*.{ts,tsx}").filter((file) =>
  VENDOR_FOLDERS.some((vendor) => new RegExp(String.raw`^${vendor}(?:[.-]|\.tsx?$)`, "u").test(file.slice(file.lastIndexOf("/") + 1))),
)

const UPPER_SNAKE = /^[A-Z][\dA-Z]*(?:_[\dA-Z]+)*$/u

const FUNCTION_NODES: ReadonlySet<string> = new Set(["ArrowFunctionExpression", "FunctionExpression"])

const LOOSE_TEST = /^it\b/mu

const ROUTES_FILE = "src/routes.ts"

const NAVIGATION_FILES = globSync("src/modules/_core/constants/*-navigation.ts")

const NAVIGATION_IMPORTS: ReadonlySet<string> = new Set([
  "lucide-react",
  "~/src/modules/_core/constants/element-ids",
  "~/src/modules/_core/constants/navigation-group",
  "~/src/modules/_core/types/admin-navigation",
  "~/src/modules/_core/types/site-navigation",
  "~/src/routes",
])

const ZOD = "zod"

const PRESENTATION_IMPORT = /^(?:~\/|(?:\.\.\/)+)src\/presentation\/(?!branding)|^lucide-react$/u

const REMOVED_FOLDERS = ["src/areas", "src/data"]

const UNIT_TEST_FOLDER = "/__test__/"

const LIB_FOLDER = "src/lib"

const TYPES_FILE = ".types.ts"

const LIB_FILES = globSync(`${LIB_FOLDER}/**/*.{ts,tsx}`).filter((file) => !file.includes(UNIT_TEST_FOLDER))

const LIB_TOPICS = globSync(`${LIB_FOLDER}/*/`).map((folder) => ({
  files: LIB_FILES.filter((file) => file.startsWith(`${folder}/`) && !file.endsWith(TYPES_FILE)),
  folder,
}))

const SITE_ENTRIES = globSync(["src/{client,router,server,start}.{ts,tsx}", "src/routes/**/*.{ts,tsx}"]).filter(
  (file) => !file.includes(UNIT_TEST_FOLDER),
)

const SHIPPED_FILES = shippedFiles(SITE_ENTRIES)

const MODULE_DOUBLES = `${LIB_FOLDER}/testing/mocks/`

const CODE_FILES = [
  ...LIB_FILES.filter((file) => !file.startsWith(MODULE_DOUBLES)),
  ...globSync(["scripts/*.ts", "src/modules/_core/utils/*.ts"]),
]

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

const textOf = (node: ESTree.Node): string => {
  if (node.type === "TemplateElement") {
    return node.value.raw
  }

  return "value" in node && typeof node.value === "string" ? node.value : ""
}

const stringsOf = (node: ESTree.Node): string[] => [textOf(node), ...childNodes(node).flatMap(([, child]) => stringsOf(child))]

const isUtility = (token: string): boolean => {
  const utility = token.slice(token.lastIndexOf(":") + 1).replace(/^-/u, "")

  return TAILWIND_UTILITIES.some((name) => utility === name || utility.startsWith(`${name}-`))
}

const isClassList = (text: string): boolean => text.split(/\s+/u).filter((token) => isUtility(token)).length > 1

const CUSTOM_FOLDER = "src/presentation/components/custom"

const HOOKS_FOLDER = "src/hooks"

const STYLES_FOLDER = "src/presentation/styles"

const STYLE_FILES = globSync(`${STYLES_FOLDER}/*/*.ts`).filter((file) => !file.includes(UNIT_TEST_FOLDER))

const COMPONENT_FILES = globSync("src/{presentation,routes}/**/*.tsx").filter((file) => !file.includes("/__test__/"))

const PRIMITIVE_FILES = globSync("src/presentation/components/shadcn/*.tsx")

const ONE_COMPONENT_FILES = globSync("{remotion/src,src/{presentation,providers,routes}}/**/*.tsx").filter(
  (file) => !file.includes(UNIT_TEST_FOLDER) && !PRIMITIVE_FILES.includes(file),
)

const COMPONENT_NAME = /^[A-Z](?=.*[a-z])/u

const functionsDeclaredBy = (statement: Node): string[] => {
  const declaration = statement.type === "ExportNamedDeclaration" ? statement.declaration : statement
  if (declaration?.type === "FunctionDeclaration") {
    return [declaration.id?.name ?? ""]
  }

  if (declaration?.type === "VariableDeclaration") {
    return declaration.declarations.flatMap(({ id, init }) =>
      id.type === "Identifier" && init && FUNCTION_NODES.has(init.type) ? [id.name] : [],
    )
  }

  return []
}

const functionsOf = (file: string): string[] =>
  analyzeModule({ file, source: readFileSync(file, "utf8") }).program.body.flatMap((statement: Node) => functionsDeclaredBy(statement))

const VALUE_DECLARATIONS = new Set(["FunctionDeclaration", "VariableDeclarator"])

const componentsOf = (file: string): string[] =>
  analyzeModule({ file, source: readFileSync(file, "utf8") })
    .bindings.filter(({ declaration, name }) => VALUE_DECLARATIONS.has(declaration.type) && COMPONENT_NAME.test(name))
    .map(({ name }) => name)

const isPartOf = ({ file, part }: { readonly file: string; readonly part: string }): boolean =>
  part.toLowerCase().includes(basename(file, ".tsx").replaceAll("-", ""))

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

const isLazyLoader = (binding: SyntaxTree["binding"]): boolean =>
  binding.kind === SYNTAX_TREE.BINDING_KIND.IMPORT &&
  LAZY_LOADERS.some(({ name, source }) => binding.source === source && binding.path.includes(name))

const isControlPackage = (specifier: string): boolean =>
  CONTROL_PACKAGES.some((control) => specifier === control || specifier.startsWith(`${control}/`))

const lazyModulesOf = (file: string): string[] => {
  const { bindings, imports } = analyzeModule({ file, source: readFileSync(file, "utf8") })

  return bindings.some((binding) => isLazyLoader(binding)) ? imports.map(({ source }) => resolveImport({ file, specifier: source })) : []
}

const BARRELS = "{e2e,remotion/src,scripts,src}/**/*.entries.ts"

const TYPES_FOLDER = "src/types"

const UNCHECKED_IMPORTS = [`${TYPES_FOLDER}/content-indexes.d.ts`, `${TYPES_FOLDER}/vitest.d.ts`]

const ROUTE_TREE_FILE = "src/routeTree.gen.ts"

const TYPE_IMPORT = /\bimport(?: type |\()/u

const CODE_SOURCE = /(?<!\.d)\.tsx?$/u

const TRACKED_CODE = spawnSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), ["ls-files", "-z", "*.ts", "*.tsx"], { encoding: "utf8" })
  .stdout.split("\0")
  .filter(Boolean)

const CODE_FOLDERS = new Set(TRACKED_CODE.map((file) => dirname(file)))

const DECLARATION_FILES = TRACKED_CODE.filter((file) => file.endsWith(".d.ts"))

const AUGMENTING_FILES = TRACKED_CODE.filter((file) => CODE_SOURCE.test(file)).filter((file) => {
  const source = readFileSync(file, "utf8")

  return (
    source.includes("declare ") &&
    analyzeModule({ file, source }).program.body.some((statement: Node) => statement.type === "TSModuleDeclaration")
  )
})

interface ExportedValue {
  readonly kind: string
  readonly name: string
}

const exportedValuesOf = (file: string): ExportedValue[] =>
  analyzeModule({ file, source: readFileSync(file, "utf8") }).program.body.flatMap((statement: Node) => {
    if (statement.type !== "ExportNamedDeclaration" || !statement.declaration) {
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

const isComputedNode = (node: ESTree.Node): boolean =>
  COMPUTED_NODES.has(node.type) || childNodes(node).some(([, child]) => isComputedNode(child))

const writtenConstantsOf = (file: string): string[] => {
  const { bindings, program } = analyzeModule({ file, source: readFileSync(file, "utf8") })
  const codeReferences = bindings.filter(({ name }) => !UPPER_SNAKE.test(name)).flatMap(({ references }) => references)
  const usesCode = ({ end, start }: { readonly end: number; readonly start: number }): boolean =>
    codeReferences.some((reference) => reference.start >= start && reference.end <= end)

  return program.body
    .map((statement: Node) => (statement.type === "ExportNamedDeclaration" ? statement.declaration : statement))
    .flatMap((statement) => (statement?.type === "VariableDeclaration" ? statement.declarations : []))
    .flatMap(({ id, init }) =>
      id.type === "Identifier" && UPPER_SNAKE.test(id.name) && init && !isComputedNode(init) && !usesCode(init) ? [id.name] : [],
    )
}

const misplacedConstantsOf = (file: string): string[] => {
  const constants = analyzeModule({ file, source: readFileSync(file, "utf8") })
    .bindings.filter(({ kind, name }) => kind === SYNTAX_TREE.BINDING_KIND.LOCAL && UPPER_SNAKE.test(name))
    .toSorted((first, second) => first.statement.start - second.statement.start)

  return constants.flatMap(({ name, statement }, index) => {
    const previous = constants[index - 1]
    if (!previous || previous.name < name) {
      return []
    }

    return previous.references.some(({ end, start }) => start > statement.start && end <= statement.end) ? [] : [name]
  })
}

const importsOf = (file: string): string[] => {
  const { imports, program } = analyzeModule({ file, source: readFileSync(file, "utf8") })
  const statements = program.body.flatMap((statement) => {
    if (statement.type === "ImportDeclaration" || statement.type === "ExportAllDeclaration") {
      return [statement.source.value]
    }

    return statement.type === "ExportNamedDeclaration" && statement.source ? [statement.source.value] : []
  })

  return [...new Set([...statements, ...imports.map(({ source }) => source)])].toSorted(codeUnitOrder)
}

describe("the source layout", () => {
  it(`keeps ${ROUTES_FILE} free of imports, so every runtime can load the paths`, () => {
    expect(importsOf(ROUTES_FILE)).toStrictEqual([])
  })

  it.each(NAVIGATION_FILES)("lets %s import only what the Remotion project can load", (file) => {
    expect(importsOf(file).filter((source) => !NAVIGATION_IMPORTS.has(source))).toStrictEqual([])
  })

  it.each(REMOVED_FOLDERS)("has no %s: a list lives with the table, the vendor or the file that owns it", (folder) => {
    expect(existsSync(folder)).toBe(false)
  })

  it("keeps one kind of code file in a folder, .ts or .tsx, never both", () => {
    const folders = [...CODE_FOLDERS].map((folder) => ({
      folder,
      kinds: new Set(TRACKED_CODE.filter((file) => dirname(file) === folder).map((file) => extname(file))),
    }))

    expect(folders.filter(({ kinds }) => kinds.size > 1).map(({ folder }) => folder)).toStrictEqual([])
  })

  it("groups every test in a describe named after the function or the subject it tests, so no test stands loose in its file", () => {
    expect(globSync("src/**/*.test.{ts,tsx}").filter((file) => LOOSE_TEST.test(readFileSync(file, "utf8")))).toStrictEqual([])
  })

  it(`keeps every hook of ${HOOKS_FOLDER} in the folder of its part`, () => {
    expect(globSync(`${HOOKS_FOLDER}/*.*`)).toStrictEqual([])
  })

  it("declares one component and no other function in a component file, so a second component has its own file and a helper lives in src/lib or a hook in src/hooks", () => {
    const crowded = ONE_COMPONENT_FILES.map((file) => ({ file, functions: functionsOf(file) }))
      .filter(({ functions }) => functions.length > 1)
      .filter(({ functions }) => functions.some((name) => COMPONENT_NAME.test(name)))

    expect(crowded.map(({ file, functions }) => `${file}: ${functions.join(", ")}`)).toStrictEqual([])
  })

  it("declares in the file of a shadcn primitive only the parts of that primitive, under its name, so a component of our own has a file of its own", () => {
    const strangers = PRIMITIVE_FILES.map((file) => ({ file, parts: componentsOf(file) }))
      .filter(({ parts }) => parts.length > 1)
      .flatMap(({ file, parts }) => parts.filter((part) => !isPartOf({ file, part })).map((part) => `${file}: ${part}`))

    expect(strangers).toStrictEqual([])
  })

  it(`keeps every component of ${CUSTOM_FOLDER} in the folder of its area, and nothing but components there, so a class list or a column width has its place in ${STYLES_FOLDER}`, () => {
    expect(globSync(`${CUSTOM_FOLDER}/*.*`)).toStrictEqual([])
    expect(globSync(`${CUSTOM_FOLDER}/**/*.ts`).filter((file) => !file.includes(UNIT_TEST_FOLDER))).toStrictEqual([])
  })

  it("keeps each plugin we add to Better Auth in a file of its own that has the plugin's id as its name", () => {
    const plugins = globSync("src/**/*.ts", { exclude: ["src/**/__test__/**"] }).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("satisfies BetterAuthPlugin")
        .slice(0, -1)
        .map((source) => ({ file, source })),
    )

    expect(plugins.map(({ file }) => file).toSorted(codeUnitOrder)).toStrictEqual(globSync(AUTH_PLUGIN_FILES).toSorted(codeUnitOrder))
    expect(
      plugins.filter(({ file, source }) => !source.includes(`id: "${basename(file, ".ts").replace("auth.plugins.", "")}"`)),
    ).toStrictEqual([])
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

  it("names a type of the code or of a package in a .ts file, where the type check reports a missing name, and not in a .d.ts file, where skipLibCheck hides it; only the virtual modules and Vitest's matchers have no other place", () => {
    expect(DECLARATION_FILES.filter((file) => TYPE_IMPORT.test(readFileSync(file, "utf8")))).toStrictEqual(UNCHECKED_IMPORTS)
  })

  it(`declares what the code adds to package and global types in ${TYPES_FOLDER}, never inside a code file; only the router's generated ${ROUTE_TREE_FILE} registers its own`, () => {
    expect(AUGMENTING_FILES.filter((file) => file.startsWith(`${TYPES_FOLDER}/`))).toContain(`${TYPES_FOLDER}/table.ts`)
    expect(AUGMENTING_FILES.filter((file) => !file.startsWith(`${TYPES_FOLDER}/`))).toStrictEqual([ROUTE_TREE_FILE])
  })

  it(`keeps a vendor's code in its folder of ${INTEGRATIONS_FOLDER}, never in src/lib under the vendor's name`, () => {
    expect(VENDOR_NAMED_FILES).toStrictEqual([])
  })

  it(`gives every file of ${LIB_FOLDER} a topic folder, whose files the live site either all runs or never runs`, () => {
    const mixed = LIB_TOPICS.filter(({ files }) => new Set(files.map((file) => SHIPPED_FILES.has(file))).size > 1)

    expect(globSync(`${LIB_FOLDER}/*.*`)).toStrictEqual([])
    expect(mixed.map(({ files, folder }) => `${folder}: ${files.filter((file) => !SHIPPED_FILES.has(file)).join(", ")}`)).toStrictEqual([])
  })
})

describe("the place of the constants", () => {
  it("exports no constant from src/lib, scripts or src/modules/_core/utils, whose files export code; a constant, written or computed, lives in a constants file, except in the doubles, which export what the module they stand for exports", () => {
    expect(
      CODE_FILES.flatMap((file) =>
        exportedValuesOf(file)
          .filter(({ name }) => UPPER_SNAKE.test(name))
          .filter((value) => !isCodeExport(value))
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

  it("lists the constants of a constants file or a style file in alphabetical order, each one built from others right after the last of them", () => {
    expect(
      [...CONSTANTS_FILES, ...STYLE_FILES].flatMap((file) => misplacedConstantsOf(file).map((name) => `${file}: ${name}`)),
    ).toStrictEqual([])
  })

  it("keeps every written constant of an integration or a module in its .constants.ts file, exported or not", () => {
    expect(FOLDER_FILES.flatMap((file) => writtenConstantsOf(file).map((name) => `${file}: ${name}`))).toStrictEqual([])
  })

  it(`gives each topic one file of constants: the table's or the vendor's own, and ${CORE_CONSTANTS_FOLDER} for a topic of neither`, () => {
    const owners = new Set(globSync("src/{integrations,modules}/*/*.constants.ts").map((file) => basename(file, ".constants.ts")))

    expect(CORE_CONSTANTS_FILES.filter((file) => owners.has(basename(file, ".ts")))).toStrictEqual([])
  })

  it(`keeps only values in ${CORE_CONSTANTS_FOLDER}: no exported function and no ${ZOD} import`, () => {
    const functions = Object.entries(CORE_CONSTANTS_MODULES).flatMap(([file, exports]) =>
      Object.entries(exports)
        .filter(([, value]) => typeof value === "function")
        .map(([name]) => `${file}: ${name}`),
    )

    expect(Object.keys(CORE_CONSTANTS_MODULES)).toHaveLength(CORE_CONSTANTS_FILES.length)
    expect(functions).toStrictEqual([])
    expect(CORE_CONSTANTS_FILES.filter((file) => importsOf(file).includes(ZOD))).toStrictEqual([])
  })

  it(`keeps no class list in ${CORE_CONSTANTS_FOLDER}, and imports nothing but the branding from src/presentation and nothing from lucide-react but the icons of the menus: how a value looks lives beside the component that renders it`, () => {
    const classLists = CORE_CONSTANTS_FILES.flatMap((file) =>
      stringsOf(analyzeModule({ file, source: readFileSync(file, "utf8") }).program)
        .filter((text) => isClassList(text))
        .map((text) => `${file}: ${text}`),
    )
    const presentationImports = CORE_CONSTANTS_FILES.filter((file) => !NAVIGATION_FILES.includes(file)).flatMap((file) =>
      importsOf(file)
        .filter((specifier) => PRESENTATION_IMPORT.test(specifier))
        .map((specifier) => `${file}: ${specifier}`),
    )

    expect(classLists).toStrictEqual([])
    expect(presentationImports).toStrictEqual([])
  })
})
