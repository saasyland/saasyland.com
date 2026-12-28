import { readdirSync } from "node:fs"
import { type ESTree, defineRule } from "vite-plus/lint/plugins"

import { ancestorsOf, isVendoredFile, nameOf } from "./ast.ts"

const MODULES_FOLDER = new URL("../../modules/", import.meta.url)

const SHARED_MODULE = "_core"

const HYPHENATED_LETTER = /-(?<letter>\w)/gu

const TABLE_IDS: ReadonlySet<string> = new Set(
  readdirSync(MODULES_FOLDER)
    .filter((folder) => folder !== SHARED_MODULE)
    .map((folder) => `${folder.replaceAll(HYPHENATED_LETTER, (_, letter: string) => letter.toUpperCase())}Id`),
)

const PROPS_SUFFIX = "Props"

const ZOD = "zod"

const ZOD_FILE = /\.zod\.ts$|\/src\/modules\/_core\/zod\/[^/]+$/u

const NO_SCHEMA_CALLS = new Set(["config", "flattenError", "prettifyError", "treeifyError"])

const SEARCH_VALIDATOR = "validateSearch"

const SCHEMA_DERIVATIONS = new Set(["extend", "omit", "pick", "safeExtend"])

const SCHEMA_NAME = /Schemas?$/u

const rootOf = (node: ESTree.TSTypeName): string => (node.type === "TSQualifiedName" ? rootOf(node.left) : nameOf(node))

const isNamedOnly = (node: ESTree.TSType): boolean => {
  if (node.type === "TSIndexedAccessType") {
    return node.indexType.type === "TSLiteralType" && isNamedOnly(node.objectType)
  }

  return node.type === "TSTypeReference" && !node.typeArguments
}

export const noRenamingAlias = defineRule({
  create: (context) => ({
    TSTypeAliasDeclaration: (node) => {
      if (isNamedOnly(node.typeAnnotation)) {
        context.report({ data: { name: node.id.name }, messageId: "rename", node: node.id })
      }
    },
  }),

  meta: {
    docs: {
      description: "A type has one name, the one its owner gives it.",
    },
    messages: {
      rename: '{{name}} is a second name for a type that has one. Write the first name where the type is used, such as `Course["select"]`.',
    },
    type: "problem",
  },
})

export const noSingleUseType = defineRule({
  create: (context) => {
    const declared = new Map<string, ESTree.Node>()
    const uses = new Map<string, ESTree.Node[]>()

    const declare = (node: ESTree.TSInterfaceDeclaration | ESTree.TSTypeAliasDeclaration): void => {
      const isProps = node.id.name.endsWith(PROPS_SUFFIX)

      if (node.parent.type === "Program" && !isProps && !isVendoredFile(context.filename)) {
        declared.set(node.id.name, node)
      }
    }
    const use = ({ name, node }: { readonly name: string; readonly node: ESTree.Node }): void => {
      uses.set(name, [...(uses.get(name) ?? []), node])
    }

    const isInlinable = ([name, declaration]: readonly [string, ESTree.Node]): boolean => {
      const [first, ...others] = uses.get(name) ?? []

      return others.length === 0 && Boolean(first && !ancestorsOf(first).includes(declaration))
    }

    return {
      ExportSpecifier: (node) => {
        declared.delete(nameOf(node.local))
      },

      "Program:exit": () => {
        for (const [name, node] of [...declared].filter((entry) => isInlinable(entry))) {
          context.report({ data: { name }, messageId: "once", node })
        }
      },

      TSInterfaceDeclaration: declare,

      TSInterfaceHeritage: (node) => {
        use({ name: nameOf(node.expression), node })
      },

      TSTypeAliasDeclaration: declare,

      TSTypeReference: (node) => {
        use({ name: rootOf(node.typeName), node })
      },
    }
  },

  meta: {
    docs: {
      description: "A type used once is written where it is used, or inferred.",
    },
    messages: {
      once: "{{name}} is used once. Write the type where it is used, take it from its owner with Pick or an indexed type, or let TypeScript infer it. Only the props of a component keep a name of their own.",
    },
    type: "problem",
  },
})

const isTextType = (node: ESTree.TSType): boolean =>
  node.type === "TSStringKeyword" || (node.type === "TSUnionType" && node.types.some((type) => isTextType(type)))

export const idsFromTables = defineRule({
  create: (context) => ({
    TSPropertySignature: (node) => {
      const name = nameOf(node.key)

      if (TABLE_IDS.has(name) && node.typeAnnotation && isTextType(node.typeAnnotation.typeAnnotation)) {
        context.report({ data: { name }, messageId: "id", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "The id of a row takes its type from the column of its table, so a change of the column reaches every place.",
    },
    messages: {
      id: '{{name}} is typed by hand. Take its type from the table through the module\'s interface, such as `Course["select"]["id"]`.',
    },
    type: "problem",
  },
})

const builderOf = (node: ESTree.Node): string => {
  if (node.type === "CallExpression") {
    return builderOf(node.callee)
  }

  if (node.type === "MemberExpression") {
    const builder = builderOf(node.object)

    if (builder.length === 0) {
      return nameOf(node.property)
    }

    return builder
  }

  return nameOf(node)
}

const isSchemaCall = (node: ESTree.Node): boolean => {
  if (node.type === "CallExpression" && node.callee.type === "MemberExpression") {
    const { object, property } = node.callee

    return (
      (nameOf(object) === ZOD && !NO_SCHEMA_CALLS.has(nameOf(property))) ||
      (SCHEMA_DERIVATIONS.has(nameOf(property)) && SCHEMA_NAME.test(builderOf(object)))
    )
  }

  return false
}

const isSearchValidator = (node: ESTree.Node): boolean => node.type === "Property" && nameOf(node.key) === SEARCH_VALIDATOR

export const zodInZodFiles = defineRule({
  create: (context) => ({
    CallExpression: (node) => {
      const isPlaced =
        ZOD_FILE.test(context.filename) || ancestorsOf(node).some((ancestor) => isSchemaCall(ancestor) || isSearchValidator(ancestor))

      if (isSchemaCall(node) && !isPlaced) {
        context.report({ messageId: "placement", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "Every schema is in the one Zod file of its owner, and everything else only uses it.",
    },
    messages: {
      placement:
        "Write this schema in the .zod.ts file of its owner, as an entry of its one <owner>ZodSchemas object: the table's module, the vendor's folder, or src/modules/_core/zod/<topic>.ts when it belongs to neither; the browser tests have e2e/e2e.zod.ts and the scripts scripts/scripts.zod.ts. Only the validateSearch of a route is written in place.",
    },
    type: "problem",
  },
})
