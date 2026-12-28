import { globSync, readFileSync } from "node:fs"
import { basename } from "node:path"
import { describe, expect, it } from "vite-plus/test"
import { type ESTree, parseSync } from "vite/rolldown/utils"

const FIRST_LETTER = /(?:^|-)(?<letter>\w)/gu

const FILE_ENDING = /(?:\.(?:types|zod))?\.ts$/u

const READER_LANGUAGE_PARSERS = /from "@internationalized\//u

const TYPE_EXPORT = /^export (?:declare )?(?:interface|type)\b|^export \{[^}]*\btype\b/mu

const HOMES = {
  CONSTANTS: ["src/integrations/*/*.constants.ts", "src/modules/[!_]*/*.constants.ts", "src/modules/_core/constants/*.ts"],
  SCHEMAS: [
    "src/integrations/*/*.zod.ts",
    "src/modules/[!_]*/*.zod.ts",
    "src/modules/_core/zod/*.ts",
    "e2e/e2e.zod.ts",
    "scripts/scripts.zod.ts",
  ],
  TYPES: [
    "src/integrations/*/*.types.ts",
    "src/modules/[!_]*/*.types.ts",
    "src/modules/_core/types/*.ts",
    "e2e/e2e.types.ts",
    "remotion/src/remotion.types.ts",
  ],
} as const

const TYPE_FILES = globSync(HOMES.TYPES)

const SCHEMA_FILES = globSync(HOMES.SCHEMAS)

const SHADCN_FILES = "src/presentation/components/shadcn/**"

const PACKAGE_TYPES = "src/types/**"

const GENERATED_FILES = "src/routeTree.gen.ts"

const SCREENSHOTS = "e2e/specs/__screenshots__/**"

const CODE_FILES = globSync("{e2e,remotion/src,scripts,src}/**/*.{ts,tsx}", {
  exclude: [SHADCN_FILES, PACKAGE_TYPES, GENERATED_FILES, SCREENSHOTS],
})

const pascalCase = (file: string): string =>
  basename(file)
    .replace(FILE_ENDING, "")
    .replaceAll(FIRST_LETTER, (_, letter: string) => letter.toUpperCase())

const schemasNameOf = (file: string): string => {
  const name = pascalCase(file)

  return `${name.charAt(0).toLowerCase()}${name.slice(1)}ZodSchemas`
}

const exportsOf = (file: string): ESTree.Program["body"][number][] =>
  parseSync(file, readFileSync(file, "utf8")).program.body.filter(({ type }) => type.startsWith("Export"))

const typeNameOf = (statement: ESTree.Program["body"][number]): string => {
  if (statement.type === "ExportNamedDeclaration") {
    const { declaration } = statement
    const isGenericType = declaration?.type === "TSTypeAliasDeclaration" && Boolean(declaration.typeParameters)

    return declaration?.type === "TSInterfaceDeclaration" || isGenericType ? declaration.id.name : statement.type
  }

  return statement.type
}

const misplaced = ({ ending, homes }: { readonly ending: string; readonly homes: readonly string[] }): string[] => {
  const placed = new Set(globSync(homes))

  return CODE_FILES.filter((file) => file.endsWith(ending) && !placed.has(file))
}

const constantNamesOf = (statement: ESTree.Program["body"][number]): string[] => {
  if (statement.type === "ExportNamedDeclaration" && statement.declaration?.type === "VariableDeclaration") {
    return statement.declaration.declarations.map(({ id }) => (id.type === "Identifier" ? id.name : id.type))
  }

  return [statement.type]
}

describe("the types files", () => {
  it.each(TYPE_FILES)("%s exports one interface, named after the file, whose keys are the types", (file) => {
    expect(exportsOf(file).map((statement) => typeNameOf(statement))).toStrictEqual([pascalCase(file)])
  })
})

describe("the place of types, schemas and constants", () => {
  it("is the table's module, the vendor's folder or _core, with one file more for the browser tests, the scripts and the videos", () => {
    expect(misplaced({ ending: ".types.ts", homes: HOMES.TYPES })).toStrictEqual([])
    expect(misplaced({ ending: ".zod.ts", homes: HOMES.SCHEMAS })).toStrictEqual([])
    expect(misplaced({ ending: ".constants.ts", homes: HOMES.CONSTANTS })).toStrictEqual([])
  })

  it("holds every type that a second file reads", () => {
    const places = new Set(TYPE_FILES)
    const otherFiles = CODE_FILES.filter((file) => !places.has(file))

    expect(otherFiles.filter((file) => TYPE_EXPORT.test(readFileSync(file, "utf8")))).toStrictEqual([])
  })
})

describe("the schema files", () => {
  it.each(SCHEMA_FILES)("%s exports one object, named after the file, whose keys are the schemas", (file) => {
    expect(exportsOf(file).flatMap((statement) => constantNamesOf(statement))).toStrictEqual([schemasNameOf(file)])
  })

  it("import no parser of the reader's language, which the Worker would load on every cold start", () => {
    expect(SCHEMA_FILES.filter((file) => READER_LANGUAGE_PARSERS.test(readFileSync(file, "utf8")))).toStrictEqual([])
  })
})
