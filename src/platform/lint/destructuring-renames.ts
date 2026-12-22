import { type ESTree, defineRule } from "vite-plus/lint/plugins"

const RESERVED_WORDS = new Set([
  "arguments",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "eval",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "implements",
  "import",
  "in",
  "instanceof",
  "interface",
  "let",
  "new",
  "null",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
])

const isCamelCase = (name: string): boolean => !name.includes("_") && name !== name.toUpperCase()

const boundName = (value: ESTree.Node): ESTree.Node => (value.type === "AssignmentPattern" ? value.left : value)

export const noDestructuringRename = defineRule({
  create: (context) => ({
    ObjectPattern: (node) => {
      for (const property of node.properties) {
        if (property.type === "Property" && !property.computed && property.key.type === "Identifier") {
          const key = property.key.name
          const bound = boundName(property.value)

          const isRenamed = bound.type === "Identifier" && bound.name !== key
          if (isRenamed && !RESERVED_WORDS.has(key) && isCamelCase(key)) {
            context.report({ data: { key, name: bound.name }, messageId: "rename", node: property })
          }
        }
      }
    },
  }),

  meta: {
    docs: {
      description:
        "A destructured property keeps its own name, unless the key cannot be a binding or is an external field that is not camelCase.",
    },
    messages: {
      rename:
        "Destructure `{{key}}` under its own name instead of `{{name}}`, or read it as a member where that name is taken: /docs/conventions/code-style#destructuring",
    },
    type: "problem",
  },
})
