import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"
import type { SyntaxTree } from "~/src/modules/_core/types/syntax-tree"

import { analyzeModule, resolveSourceFile } from "~/src/lib/features/module-bindings"
import { closureOf } from "~/src/lib/programs/import-closure"

const AUTH_FOLDER = "src/integrations/better-auth/"
const DATABASE_WRITE = /\bdb\s*\.(?:delete|insert|run|update)\(/u
const GET_FUNCTION = /\bconst (?<name>\w+) = createServerFn\((?!\{ method: HTTP\.METHOD\.POST \}\))/gu
const SEPARATOR = " "

const SOURCE_FILES = globSync("src/**/*.{ts,tsx}", { exclude: ["src/**/__test__/**", "src/lib/testing/**", "src/**/*.d.ts"] })

interface Declared {
  readonly file: string
  readonly name: string
}

const entryOf = ({ file, name }: Declared): string => [file, name].join(SEPARATOR)

const declaredOf = (entry: string): Declared => {
  const [file = "", name = ""] = entry.split(SEPARATOR)

  return { file, name }
}

const getFunctionsThatWrite = (files: ReadonlyMap<string, string>): string[] => {
  const paths = new Set(files.keys())
  const modules = new Map<string, SyntaxTree["module"]>()

  const moduleOf = (file: string): SyntaxTree["module"] => {
    const module = modules.get(file) ?? analyzeModule({ file, source: files.get(file) ?? "" })
    modules.set(file, module)

    return module
  }

  const declarationsOf = (entry: string): SyntaxTree["declared"]["declaration"][] => {
    const { file, name } = declaredOf(entry)

    return moduleOf(file)
      .bindings.filter((binding) => binding.kind === SYNTAX_TREE.BINDING_KIND.LOCAL && binding.name === name)
      .map(({ declaration }) => declaration)
      .filter(({ type }) => !SYNTAX_TREE.TYPE_DECLARATIONS.has(type))
  }

  const originOf = ({ binding, file }: { readonly binding: SyntaxTree["binding"]; readonly file: string }): string[] => {
    if (binding.kind === SYNTAX_TREE.BINDING_KIND.LOCAL) {
      return [entryOf({ file, name: binding.name })]
    }

    const source = resolveSourceFile({ files: paths, from: file, specifier: binding.source })

    return source && !source.startsWith(AUTH_FOLDER) ? binding.path.map((name) => entryOf({ file: source, name })) : []
  }

  const usedBy = (entry: string): string[] => {
    const { file } = declaredOf(entry)

    return declarationsOf(entry).flatMap(({ end, start }) =>
      moduleOf(file)
        .bindings.filter(({ references }) => references.some((reference) => reference.start >= start && reference.start < end))
        .flatMap((binding) => originOf({ binding, file })),
    )
  }

  const writes = (entry: string): boolean =>
    declarationsOf(entry).some(({ end, start }) => DATABASE_WRITE.test(files.get(declaredOf(entry).file)?.slice(start, end) ?? ""))

  return [...files].flatMap(([file, text]) =>
    [...text.matchAll(GET_FUNCTION)].flatMap(({ groups: { name = "" } = {} }) =>
      [...closureOf({ entries: [entryOf({ file, name })], importsOf: usedBy })]
        .filter((entry) => writes(entry))
        .map((entry) => `${name} is a GET and writes in ${declaredOf(entry).name} of ${declaredOf(entry).file}`),
    ),
  )
}

const HELPER = "src/record-opening.ts"

const withReader = (handler: string): Map<string, string> =>
  new Map([
    [
      "src/get-lesson.ts",
      `import { auth } from "~/src/integrations/better-auth/auth.server"\nimport { LESSON } from "~/src/lesson"\nimport { recordOpening } from "~/src/record-opening"\n\nexport const getLesson = ${handler}\n`,
    ],
    ["src/integrations/better-auth/auth.server.ts", "export const auth = { end: () => db.delete(session) }\n"],
    ["src/lesson.ts", "export const LESSON = 1\n"],
    [
      HELPER,
      "export interface Opening { readonly id: string }\n\nconst save = () =>\n  db\n    .update(license)\n    .set({ opened: true })\n\nexport const recordOpening = () => save()\n",
    ],
  ])

describe("getFunctionsThatWrite", () => {
  it.each([
    ["in its handler", "db.insert(opening)", "getLesson of src/get-lesson.ts"],
    ["in a raw statement", "db.run(statement)", "getLesson of src/get-lesson.ts"],
    ["in a batch", "db.batch([db.delete(opening)])", "getLesson of src/get-lesson.ts"],
    ["in a helper of a helper", "recordOpening()", `save of ${HELPER}`],
  ])("finds a GET server function that writes %s", (_, statement, place) => {
    const files = withReader(`createServerFn({ method: HTTP.METHOD.GET }).handler(() => ${statement})`)

    expect(getFunctionsThatWrite(files)).toStrictEqual([`getLesson is a GET and writes in ${place}`])
  })

  it("takes a server function without a method for a GET, as TanStack Start does", () => {
    const files = withReader("createServerFn().handler(() => db.insert(opening))")

    expect(getFunctionsThatWrite(files)).toStrictEqual(["getLesson is a GET and writes in getLesson of src/get-lesson.ts"])
  })

  it.each([
    ["a GET that only reads", "createServerFn({ method: HTTP.METHOD.GET }).handler(() => db.select().from(LESSON))"],
    ["a GET that asks Better Auth for the session", "createServerFn({ method: HTTP.METHOD.GET }).handler(() => auth.api.getSession())"],
    ["a POST that writes", "createServerFn({ method: HTTP.METHOD.POST }).handler(() => recordOpening())"],
  ])("passes %s", (_, handler) => {
    expect(getFunctionsThatWrite(withReader(handler))).toStrictEqual([])
  })
})

describe("the methods of the server functions", () => {
  it("are POST for every one that writes to the database, itself or through what it calls", () => {
    const files = new Map(SOURCE_FILES.map((file) => [file, readFileSync(file, "utf8")] as const))

    expect(getFunctionsThatWrite(files)).toStrictEqual([])
  })
})
