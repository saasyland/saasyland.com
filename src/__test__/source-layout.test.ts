import { spawnSync } from "node:child_process"
import { existsSync, globSync, readFileSync, readdirSync, statSync } from "node:fs"
import { basename } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { BINDING_KIND, type ModuleBinding, analyzeModule } from "~/src/lib/features/module-bindings"
import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/lib/programs/executables"
import { importClosure, importSpecifiers, resolveImport, shippedFiles } from "~/src/lib/testing/lib/import-closure"

type Node = ReturnType<typeof analyzeModule>["program"]["body"][number]

const AREAS_FOLDER = "src/areas"

const CONSTANTS_FILES = globSync(["src/modules/_core/constants/*.ts", "src/**/*.constants.ts"]).filter(
  (file) => !file.includes("/__test__/"),
)

const INTEGRATIONS_FOLDER = "src/integrations"

const LIST_FILES: ReadonlySet<string> = new Set([
  "src/integrations/better-auth/auth.access.ts",
  "src/integrations/better-auth/auth.errors.ts",
  "src/integrations/polar/polar.boot.ts",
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

const UNIT_TEST_FOLDER = "/__test__/"

const LIB_FOLDER = "src/lib"

const LIB_FILES = globSync(`${LIB_FOLDER}/**/*.{ts,tsx}`).filter((file) => !file.includes(UNIT_TEST_FOLDER))

const LIB_TOPICS = globSync(`${LIB_FOLDER}/*/`).map((folder) => ({
  files: LIB_FILES.filter((file) => file.startsWith(`${folder}/`)),
  folder,
}))

const SITE_ENTRIES = globSync(["src/{client,router,server,start}.{ts,tsx}", "src/routes/**/*.{ts,tsx}"]).filter(
  (file) => !file.includes(UNIT_TEST_FOLDER),
)

const SHIPPED_FILES = shippedFiles(SITE_ENTRIES)

const CODE_FILES = [...LIB_FILES.filter((file) => SHIPPED_FILES.has(file)), ...globSync("src/modules/_core/utils/*.ts")]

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

const CUSTOM_FOLDER = "src/presentation/components/custom"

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

const ROUTE_TREE_FILE = "src/routeTree.gen.ts"

const CODE_SOURCE = /(?<!\.d)\.tsx?$/u

const AUGMENTING_FILES = spawnSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), ["ls-files", "-z", "--", "e2e", "scripts", "src"], {
  encoding: "utf8",
})
  .stdout.split("\0")
  .filter((file) => CODE_SOURCE.test(file))
  .filter((file) => {
    const source = readFileSync(file, "utf8")

    return (
      source.includes("declare ") &&
      analyzeModule({ file, source }).program.body.some((statement: Node) => statement.type === "TSModuleDeclaration")
    )
  })

const DECLARATION_FILES = spawnSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), ["ls-files", "-z", "*.d.ts"], { encoding: "utf8" })
  .stdout.split("\0")
  .filter((file) => file !== "")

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

const isComputedNode = (node: object): boolean =>
  ("type" in node && typeof node.type === "string" && COMPUTED_NODES.has(node.type)) ||
  childNodesOf(node).some((child) => isComputedNode(child))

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
    .bindings.filter(({ kind, name }) => kind === BINDING_KIND.LOCAL && UPPER_SNAKE.test(name))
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

  it(`declares what the code adds to package and global types in ${TYPES_FOLDER}, never inside a code file; only the router's generated ${ROUTE_TREE_FILE} registers its own`, () => {
    expect(AUGMENTING_FILES).toStrictEqual([ROUTE_TREE_FILE])
  })

  it("exports no constant from src/lib or src/modules/_core/utils, whose files export code; a constant, written or computed, lives in a constants file", () => {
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

  it(`keeps a vendor's code in its folder of ${INTEGRATIONS_FOLDER}, never in src/lib or src/data under the vendor's name`, () => {
    expect(VENDOR_NAMED_FILES).toStrictEqual([])
  })

  it(`gives every file of ${LIB_FOLDER} a topic folder, whose files the live site either all runs or never runs`, () => {
    const mixed = LIB_TOPICS.filter(({ files }) => new Set(files.map((file) => SHIPPED_FILES.has(file))).size > 1)

    expect(globSync(`${LIB_FOLDER}/*.*`)).toStrictEqual([])
    expect(mixed.map(({ files, folder }) => `${folder}: ${files.filter((file) => !SHIPPED_FILES.has(file)).join(", ")}`)).toStrictEqual([])
  })

  it(`keeps only data in ${DATA_FOLDER}: no exported function and no ${ZOD} import`, () => {
    const functions = Object.entries(DATA_MODULES).flatMap(([file, exports]) =>
      Object.entries(exports)
        .filter(([, value]) => typeof value === "function")
        .map(([name]) => `${file}: ${name}`),
    )

    expect(Object.keys(DATA_MODULES)).toHaveLength(DATA_FILES.length)
    expect(functions).toStrictEqual([])
    expect(DATA_FILES.filter((file) => importsOf(file).includes(ZOD))).toStrictEqual([])
  })

  it(`keeps no class list in ${DATA_FOLDER}, and imports nothing from src/presentation or lucide-react but ${NAVIGATION_FILE}'s icons: how a value looks lives beside the component that renders it`, () => {
    const classLists = DATA_FILES.flatMap((file) =>
      stringsOf(analyzeModule({ file, source: readFileSync(file, "utf8") }).program)
        .filter((text) => isClassList(text))
        .map((text) => `${file}: ${text}`),
    )
    const presentationImports = DATA_FILES.filter((file) => file !== NAVIGATION_FILE).flatMap((file) =>
      importsOf(file)
        .filter((specifier) => PRESENTATION_IMPORT.test(specifier))
        .map((specifier) => `${file}: ${specifier}`),
    )

    expect(classLists).toStrictEqual([])
    expect(presentationImports).toStrictEqual([])
  })

  it(`keeps in ${DATA_FOLDER} only values that more than one module reads, outside src/presentation, and that the live site runs`, () => {
    const readers = DATA_FILES.map((file) => ({ file, readers: readersOf(file) }))

    expect(readers.filter(({ readers: files }) => files.length < 2).map(({ file }) => file)).toStrictEqual([])
    expect(
      readers.filter(({ readers: files }) => files.every((reader) => reader.startsWith(PRESENTATION_FOLDER))).map(({ file }) => file),
    ).toStrictEqual([])
    expect(DATA_FILES.filter((file) => !SHIPPED_FILES.has(file))).toStrictEqual([])
  })
})
