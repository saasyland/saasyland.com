import { type ESTree, definePlugin, defineRule } from "vite-plus/lint/plugins"

import type { Lint } from "~/src/modules/_core/types/lint"

import { isAbsent, isFunctionValue, isUndefined, nameOf } from "./ast.ts"
import { domOnlyRefs } from "./dom-refs.ts"
import { effectExternalSystem } from "./effect-systems.ts"
import { oneFormatter } from "./formatters.ts"
import { noHandTypedDomProps } from "./hand-typed-props.ts"
import { noConditionalMessageKey } from "./message-keys.ts"
import { namedArguments } from "./named-arguments.ts"
import { noPassThroughProps } from "./pass-through-props.ts"
import { positiveFirst } from "./positive-first.ts"
import { idsFromTables, noRenamingAlias, noSingleUseType, zodInZodFiles } from "./type-sources.ts"

const SHEBANG = "Shebang"

const DIRECTIVE =
  /(?:^[\s*]*(?:@ts-(?:expect-error|ignore|nocheck)|(?:eslint|oxlint)-disable))|\b(?:istanbul|[cv]8|node:coverage)\s+ignore\b/u

export const LINK_COMMENT_WORDS = 6

const TASK_MARKER = /\b(?:FIXME|HACK|TODO|XXX)\b/u

const LINK_COMMENT = new RegExp(String.raw`^(?:[\p{L}\p{N}'’,.:-]+ ){0,${LINK_COMMENT_WORDS}}(?:https://|/docs/)\S+$`, "u")

export const COMMENT_MESSAGES = {
  comment: `Remove this comment, or make it one line that links to where the reason lives, an https:// URL or a /docs/ path after at most ${LINK_COMMENT_WORDS} words. Say the rest in a name, a named constant or a smaller function, and put the reasoning in the commit message, the pull request or the docs.`,
  directive:
    "Remove this directive comment, which switches a check off, and fix the cause the rule, the compiler or the coverage report shows instead.",
} as const

export const commentMessageId = (text: string): keyof typeof COMMENT_MESSAGES => (DIRECTIVE.test(text) ? "directive" : "comment")

const standsAlone = ({
  comment,
  comments,
}: {
  readonly comment: Lint["commentSpan"]
  readonly comments: readonly Lint["commentSpan"][]
}): boolean => comments.every((other) => other === comment || other.endLine < comment.line - 1 || other.line > comment.endLine + 1)

export const isLinkComment = ({
  comment,
  comments,
}: {
  readonly comment: Lint["commentSpan"]
  readonly comments: readonly Lint["commentSpan"][]
}): boolean =>
  comment.line === comment.endLine &&
  commentMessageId(comment.text) === "comment" &&
  !TASK_MARKER.test(comment.text) &&
  LINK_COMMENT.test(comment.text.trim()) &&
  standsAlone({ comment, comments })

export const noComments = defineRule({
  create: (context) => ({
    Program: () => {
      const comments = context.sourceCode
        .getAllComments()
        .filter(({ type }) => type !== SHEBANG)
        .map(({ loc, value }) => ({ endLine: loc.end.line, line: loc.start.line, loc, text: value }))

      for (const comment of comments) {
        if (!isLinkComment({ comment, comments })) {
          context.report({ loc: comment.loc, messageId: commentMessageId(comment.text) })
        }
      }
    },
  }),

  meta: {
    docs: {
      description:
        "Source files carry no comments but a one-line link to where the reason lives: names, the commit message, the pull request and the docs carry the meaning.",
    },
    messages: COMMENT_MESSAGES,
    type: "problem",
  },
})

const spansLines = (node: ESTree.Node): boolean => node.loc.start.line !== node.loc.end.line

export const noMultilineTernary = defineRule({
  create: (context) => ({
    ConditionalExpression: (node) => {
      if (spansLines(node)) {
        context.report({ messageId: "multiline", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "A ternary fits on one line; longer choices are early returns, a pair of && conditions or a small component.",
    },
    messages: {
      multiline:
        'A ternary that spans lines. Keep it on one line, or choose with an early return, a pair of && conditions or a small component; conditional classes use cn("base", { classes: condition }).',
    },
    type: "problem",
  },
})

const EQUALITY = new Set(["!=", "!==", "==", "==="])

const isEmptyText = (node: ESTree.Node): boolean => node.type === "Literal" && typeof node.value === "string" && node.value.length === 0

const isTypeof = (node: ESTree.Node): boolean => node.type === "UnaryExpression" && node.operator === "typeof"

const comparesAbsence = ({ left, right }: Pick<ESTree.BinaryExpression, "left" | "right">): boolean => {
  const sides = [left, right]

  return (
    sides.some((side) => isAbsent(side) || isEmptyText(side)) ||
    (sides.some((side) => isTypeof(side)) && sides.some((side) => nameOf(side) === "undefined"))
  )
}

const ANY_CHARACTER = new Set([".", String.raw`\S`])

const findsAnyCharacter = ({ callee }: ESTree.CallExpression): boolean =>
  callee.type === "MemberExpression" &&
  nameOf(callee.property) === "test" &&
  callee.object.type === "Literal" &&
  "regex" in callee.object &&
  ANY_CHARACTER.has(callee.object.regex.pattern)

export const noAbsenceComparison = defineRule({
  create: (context) => ({
    BinaryExpression: (node) => {
      if (EQUALITY.has(node.operator) && comparesAbsence(node)) {
        context.report({ messageId: "comparison", node })
      }
    },

    CallExpression: (node) => {
      if (findsAnyCharacter(node)) {
        context.report({ messageId: "character", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "A condition asks for the value it needs; nothing is compared with null, undefined or an empty string.",
    },
    messages: {
      character:
        "A regular expression that looks for any character only asks whether there is text. Ask `text.length === 0` in a condition, and write `Boolean(text)` inside an expression.",
      comparison:
        'Ask for what is there instead of what is not: `if (user)` for an object, `if (name)` for text that may be missing, `name.length === 0` for text that is always there, `typeof name === "string"` for any text, `typeof count === "number"` for a number and `isOpen === true` for a flag. Better still, give the value a default or parse it with Zod, so it is never missing.',
    },
    type: "problem",
  },
})

export const noUndefinedFallback = defineRule({
  create: (context) => ({
    LogicalExpression: (node) => {
      if (node.operator === "??" && isUndefined(node.right)) {
        context.report({ messageId: "fallback", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "Nothing turns null into undefined with ?? undefined; the value is validated or parsed instead.",
    },
    messages: {
      fallback:
        "`?? undefined` turns null into undefined by hand. Validate the value with the module's Zod schema first, or read it with a parser that returns undefined, such as the entries of searchParamsZodSchemas in src/modules/_core/zod/search-params.ts.",
    },
    type: "problem",
  },
})

export const noUndefinedBranch = defineRule({
  create: (context) => ({
    ConditionalExpression: (node) => {
      if (isAbsent(node.consequent) || isAbsent(node.alternate)) {
        context.report({ messageId: "ternary", node })
      }
    },

    ReturnStatement: (node) => {
      if (isUndefined(node.argument)) {
        context.report({ messageId: "return", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "No ternary chooses undefined or null and no function spells out return undefined; the code says what it does instead.",
    },
    messages: {
      return:
        "`return undefined` spells out the default. Return the expression that is already undefined when nothing matches, such as find, a lookup or a Zod parse's data, or end a function that returns nothing with a bare return.",
      ternary:
        "A ternary with an undefined or null branch. Return early from a guard clause, use optional chaining or ?? with a real default, look the value up in a map or with find, render with && in JSX, or give a Vite plugin hook a filter.",
    },
    type: "problem",
  },
})

const ZOD = "zod"

const ZOD_SCHEMA = /^zod$|(?:Field|Schema)$/u

const CATCH = "catch"

const THEN = "then"

const ATTEMPT = /^attempt(?:Async|Expected)?$/u

const methodOf = ({ callee }: ESTree.CallExpression): string =>
  callee.type === "MemberExpression" && callee.property.type === "Identifier" ? callee.property.name : ""

const startsAtSchema = (node: ESTree.Node): boolean => {
  if (node.type === "CallExpression") {
    return startsAtSchema(node.callee)
  }

  if (node.type === "MemberExpression") {
    return startsAtSchema(node.object)
  }

  return node.type === "Identifier" && ZOD_SCHEMA.test(node.name)
}

const isAttempt = (node: ESTree.Node): boolean =>
  node.type === "CallExpression" && node.callee.type === "Identifier" && ATTEMPT.test(node.callee.name)

export const errorsAsResults = defineRule({
  create: (context) => ({
    CallExpression: (node) => {
      const method = methodOf(node)

      if ((method === CATCH && !startsAtSchema(node)) || (method === THEN && node.arguments.length > 1)) {
        context.report({ messageId: "handler", node })
      }
    },

    ExpressionStatement: ({ expression }) => {
      if (isAttempt(expression.type === "AwaitExpression" ? expression.argument : expression)) {
        context.report({ messageId: "ignored", node: expression })
      }
    },

    TryStatement: (node) => {
      context.report({ messageId: "statement", node })
    },
  }),

  meta: {
    docs: {
      description:
        "What can fail returns a Result from src/lib/errors/result.ts, so the type names the failure; the rest is thrown and rises to the boundary of its entry point.",
    },
    messages: {
      handler:
        "A rejection handler hides how the call fails. Run the call with attemptAsync, or attemptExpected when only some failures are expected, from src/lib/errors/result.ts and check `ok`. A failure that nobody here can act on is not caught at all.",
      ignored: "The result of this attempt is not read, so its failure is lost. Check `ok`, or write `void` when nothing depends on it.",
      statement:
        "Run the code with attempt, attemptAsync or attemptExpected from src/lib/errors/result.ts and check `ok`; clean up with `using`, or .finally() in code a browser runs. A failure that nobody here can act on is not caught at all.",
    },
    type: "problem",
  },
})

const PROMISE = "Promise"

const isPromiseType = (node: ESTree.TSType): boolean =>
  node.type === "TSTypeReference" && node.typeName.type === "Identifier" && node.typeName.name === PROMISE

export const alwaysAPromise = defineRule({
  create: (context) => ({
    TSUnionType: (node) => {
      const { parent } = node

      const isReturned = parent.type === "TSTypeAnnotation" && "returnType" in parent.parent && parent.parent.returnType === parent
      if (isReturned && node.types.some((type) => isPromiseType(type)) && !node.types.every((type) => isPromiseType(type))) {
        context.report({ messageId: "mixed", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "A function returns a promise always or never, so its caller waits for it one way and it fails one way.",
    },
    messages: {
      mixed:
        "This function returns a promise only sometimes. Type it as the promise alone, and let an implementation with nothing to await return Promise.resolve(value), or as the value alone when none of them waits.",
    },
    type: "problem",
  },
})

const isDecidedByAnIf = (node: ESTree.ThrowStatement): boolean => {
  const { parent } = node
  if (parent.type === "BlockStatement") {
    return parent.parent.type === "IfStatement" || parent.body.some(({ type }) => type === "IfStatement")
  }

  return parent.type === "IfStatement"
}

export const assertsInTests = defineRule({
  create: (context) => ({
    ThrowStatement: (node) => {
      if (isDecidedByAnIf(node)) {
        context.report({ messageId: "assert", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "A test fails through an assertion, which also narrows the type, and never through an error it throws itself.",
    },
    messages: {
      assert:
        "Read a value the test needs with `present(value)` from ~/src/lib/testing/lib/present, and check a condition with `assert(condition, message)`.",
    },
    type: "problem",
  },
})

export const noSwitch = defineRule({
  create: (context) => ({
    SwitchStatement: (node) => {
      context.report({ messageId: "switch", node })
    },
  }),

  meta: {
    docs: {
      description: "A choice between the values of a union is an object with one entry per value, so a missing one does not compile.",
    },
    messages: {
      switch: "Look the case up in an object that ends in `satisfies Record<Union, …>`, so a missing case does not compile.",
    },
    type: "problem",
  },
})

const ZOD_SOURCE = /^zod(?:\/|$)/u

const isZodNamespace = (node: ESTree.ImportDeclaration): boolean => {
  const [specifier, ...others] = node.specifiers

  return node.source.value === ZOD && others.length === 0 && specifier?.type === "ImportNamespaceSpecifier" && specifier.local.name === ZOD
}

export const zodNamespaceImport = defineRule({
  create: (context) => ({
    ImportDeclaration: (node) => {
      if (ZOD_SOURCE.test(node.source.value) && !isZodNamespace(node)) {
        context.report({ messageId: "import", node })
      }
    },
  }),

  meta: {
    docs: {
      description: "Zod is imported one way, as the namespace zod from the package root, the form Zod 4's documentation shows.",
    },
    messages: {
      import:
        'Import Zod as `import * as zod from "zod"`, or `import type * as zod from "zod"` for types only, and read every export through `zod.`.',
    },
    type: "problem",
  },
})

const BLOCK_STATEMENTS = new Set([
  "BlockStatement",
  "DoWhileStatement",
  "ForInStatement",
  "ForOfStatement",
  "ForStatement",
  "IfStatement",
  "SwitchStatement",
  "TryStatement",
  "WhileStatement",
])

type Paragraph = "afterBlock" | "beforeChecked" | "beforeReturn" | "betweenMembers"

interface Neighbours {
  readonly next: ESTree.Node
  readonly previous: ESTree.Node
}

interface Step extends Neighbours {
  readonly following: ESTree.Node | undefined
}

const neighboursIn = (nodes: readonly ESTree.Node[]): Step[] =>
  nodes.flatMap((next, index) => {
    const previous = nodes[index - 1]

    return previous ? [{ following: nodes[index + 1], next, previous }] : []
  })

const isFunctionMember = (node: ESTree.Node): boolean => node.type === "Property" && (node.method || isFunctionValue(node.value))

const isFunctionPair = ({ next, previous }: Neighbours): boolean => isFunctionMember(previous) || isFunctionMember(next)

const isMultilinePair = ({ next, previous }: Neighbours): boolean => spansLines(previous) || spansLines(next)

export const statementSpacing = defineRule({
  create: (context) => {
    const { sourceCode } = context

    const firstLine = (node: ESTree.Node): number => {
      const [first = node] = sourceCode.getCommentsBefore(node)

      return first.loc.start.line
    }

    const isSeparated = ({ next, previous }: Neighbours): boolean => firstLine(next) - previous.loc.end.line > 1

    const isChecked = ({ following, next }: Step): boolean => {
      if (next.type !== "VariableDeclaration" || following?.type !== "IfStatement" || isSeparated({ next: following, previous: next })) {
        return false
      }

      return sourceCode
        .getDeclaredVariables(next)
        .some(({ references }) =>
          references.some(({ identifier }) => identifier.start >= following.test.start && identifier.end <= following.test.end),
        )
    }

    const paragraphs: readonly { readonly applies: (step: Step) => boolean; readonly messageId: Paragraph }[] = [
      { applies: ({ previous }) => BLOCK_STATEMENTS.has(previous.type) && spansLines(previous), messageId: "afterBlock" },
      { applies: ({ next }) => next.type === "ReturnStatement", messageId: "beforeReturn" },
      { applies: isChecked, messageId: "beforeChecked" },
    ]

    const separate = ({ messageId, next, previous }: Neighbours & { readonly messageId: Paragraph }): void => {
      const lineEnd = sourceCode.text.indexOf("\n", previous.end)

      context.report({ fix: (fixer) => fixer.insertTextBeforeRange([lineEnd, lineEnd], "\n"), messageId, node: next })
    }

    const checkStatements = (statements: readonly ESTree.Node[]): void => {
      const steps = neighboursIn(statements).filter(
        ({ next, previous }) => previous.loc.end.line < next.loc.start.line && !isSeparated({ next, previous }),
      )
      for (const step of steps) {
        const paragraph = paragraphs.find(({ applies }) => applies(step))

        if (paragraph) {
          separate({ ...step, messageId: paragraph.messageId })
        }
      }
    }

    const checkMembers = ({
      members,
      needsParagraph,
    }: {
      readonly members: readonly ESTree.Node[]
      readonly needsParagraph: (pair: Neighbours) => boolean
    }): void => {
      const joined = neighboursIn(members).filter((pair) => needsParagraph(pair) && isMultilinePair(pair) && !isSeparated(pair))
      for (const pair of joined) {
        separate({ ...pair, messageId: "betweenMembers" })
      }
    }

    return {
      BlockStatement: (node) => {
        checkStatements(node.body)
      },

      ClassBody: (node) => {
        checkMembers({ members: node.body, needsParagraph: () => true })
      },

      ObjectExpression: (node) => {
        checkMembers({ members: node.properties, needsParagraph: isFunctionPair })
      },

      Program: (node) => {
        checkStatements(node.body)
      },

      StaticBlock: (node) => {
        checkStatements(node.body)
      },

      SwitchCase: (node) => {
        checkStatements(node.consequent)
      },
    }
  },

  meta: {
    docs: {
      description:
        "A blank line separates the steps of a function: after a multi-line block, before a return, before a value that the next if checks, and between multi-line methods.",
    },
    fixable: "whitespace",
    messages: {
      afterBlock: "Add a blank line after this multi-line block, so the next step starts its own paragraph.",
      beforeChecked: "Add a blank line before this declaration: it and the if that checks it are one step.",
      beforeReturn: "Add a blank line before this return, so what the function gives back stands apart from how it got there.",
      betweenMembers: "Add a blank line between these members: a multi-line method or function reads as its own paragraph.",
    },
    type: "layout",
  },
})

export default definePlugin({
  meta: { name: "code-style" },
  rules: {
    "always-a-promise": alwaysAPromise,
    "asserts-in-tests": assertsInTests,
    "dom-only-refs": domOnlyRefs,
    "effect-external-system": effectExternalSystem,
    "errors-as-results": errorsAsResults,
    "ids-from-tables": idsFromTables,
    "named-arguments": namedArguments,
    "no-absence-comparison": noAbsenceComparison,
    "no-comments": noComments,
    "no-conditional-message-key": noConditionalMessageKey,
    "no-hand-typed-dom-props": noHandTypedDomProps,
    "no-multiline-ternary": noMultilineTernary,
    "no-pass-through-props": noPassThroughProps,
    "no-renaming-alias": noRenamingAlias,
    "no-single-use-type": noSingleUseType,
    "no-switch": noSwitch,
    "no-undefined-branch": noUndefinedBranch,
    "no-undefined-fallback": noUndefinedFallback,
    "one-formatter": oneFormatter,
    "positive-first": positiveFirst,
    "statement-spacing": statementSpacing,
    "zod-in-zod-files": zodInZodFiles,
    "zod-namespace-import": zodNamespaceImport,
  },
})
