import { type ESTree, defineRule } from "vite-plus/lint/plugins"

import { nameOf } from "./ast.ts"

const FORMATTER_FILES = ["src/hooks/intl/use-format.ts", "src/integrations/use-intl/i18n.format.ts"]

const FORMATTER_IMPORTS = new Set(["createFormatter", "useFormatter"])

const INTL_FORMATTER = /^(?:DateTime|List|Number|RelativeTime)Format$/u

const LOCALE_METHOD = /^toLocale(?:Date|Time)?String$/u

const READING_METHODS = new Set(["formatToParts", "resolvedOptions"])

const OPTIONS_METHODS = new Set(["dateTime", "list", "number"])

const NAMED_OPTIONS_METHODS = new Set(["currency", "date"])

const TEST_FILE = /\/__test__\/|\/e2e\/|\/src\/lib\/testing\//u

const isReadFrom = ({ parent }: ESTree.Node): boolean => parent?.type === "MemberExpression" && READING_METHODS.has(nameOf(parent.property))

const isHandWritten = (node: ESTree.Node): boolean =>
  node.type === "Literal" || (node.type === "ObjectExpression" && !node.properties.some(({ type }) => type === "SpreadElement"))

const namedFormatsOf = (node: ESTree.Node): ESTree.Node[] => {
  if (node.type === "ObjectExpression") {
    return node.properties.flatMap((property) =>
      property.type === "Property" && nameOf(property.key) === "format" ? [property.value] : [],
    )
  }

  return []
}

const formatsOf = ({ arguments: [first, second], callee }: ESTree.CallExpression): ESTree.Node[] => {
  const method = callee.type === "MemberExpression" ? nameOf(callee.property) : ""

  if (second && OPTIONS_METHODS.has(method)) {
    return [second]
  }

  return first && NAMED_OPTIONS_METHODS.has(method) ? namedFormatsOf(first) : []
}

export const oneFormatter = defineRule({
  create: (context) => {
    if (FORMATTER_FILES.some((file) => context.filename.endsWith(file))) {
      return {}
    }

    const report = (node: ESTree.Node): void => {
      context.report({ messageId: "formatter", node })
    }
    const isTest = TEST_FILE.test(context.filename)

    return {
      CallExpression: (node) => {
        if (node.callee.type === "MemberExpression" && LOCALE_METHOD.test(nameOf(node.callee.property))) {
          report(node)
        }

        for (const format of formatsOf(node).filter((options) => isHandWritten(options))) {
          context.report({ messageId: "format", node: format })
        }
      },

      ImportSpecifier: (node) => {
        if (FORMATTER_IMPORTS.has(nameOf(node.imported))) {
          report(node)
        }
      },

      NewExpression: (node) => {
        const isFormatter = node.callee.type === "MemberExpression" && INTL_FORMATTER.test(nameOf(node.callee.property))

        if (isFormatter && !isTest && !isReadFrom(node)) {
          report(node)
        }
      },
    }
  },

  meta: {
    docs: {
      description: "Dates, amounts, numbers and lists are formatted in one place, with Intl and the named formats of I18N.FORMATS.",
    },
    messages: {
      format:
        "Name the format with its constant, such as I18N.FORMATS.number.price. A new way to show a value is a new entry of I18N.FORMATS.",
      formatter:
        "Format with useFormat() from ~/src/hooks/intl/use-format in a component or a hook, and with formatterFor(locale) from ~/src/integrations/use-intl/i18n.format anywhere else. A new way to show a value is a named format in I18N.FORMATS.",
    },
    type: "problem",
  },
})
