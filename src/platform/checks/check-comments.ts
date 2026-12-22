import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { parse as parseStylesheet } from "postcss"
import { parseSync } from "vite/rolldown/utils"
import { Parser } from "yaml"
import * as zod from "zod"

import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, runProgram, systemExecutable } from "~/src/platform/executables"
import { COMMENT_MESSAGES, type CommentSpan, commentMessageId, isLinkComment } from "~/src/platform/lint/code-style-plugin"

const STYLE_EXTENSION = ".css"
const YAML_EXTENSION = /\.ya?ml$/u
const NOT_GENERATED = ":(attr:!linguist-generated)"
const PINNED_ACTION = /^ *(?:- )?uses: [\w.-]+\/[\w./-]+@[\da-f]{40} # v\d+(?:\.\d+){0,2}$/u

export const YAML_COMMENT_MESSAGE =
  "Remove this comment. A workflow takes one comment only, the version tag of an action pinned to a commit, as in uses: owner/repo@<40-character SHA> # v4."

export const SOURCE_PATTERNS = ["*.cjs", "*.css", "*.cts", "*.js", "*.jsx", "*.mjs", "*.mts", "*.ts", "*.tsx", "*.yaml", "*.yml"] as const

export interface SourceComment extends CommentSpan {
  readonly column: number
}

const YAML_COMMENT = zod.object({ offset: zod.number(), source: zod.string(), type: zod.literal("comment") })

const YAML_CHILDREN = zod.union([
  zod.array(zod.unknown()),
  zod.record(zod.string(), zod.unknown()).transform((token) => Object.values(token)),
])

const positionAt = ({ offset, source }: { readonly offset: number; readonly source: string }): Pick<SourceComment, "column" | "line"> => ({
  column: offset - source.lastIndexOf("\n", offset - 1),
  line: source.slice(0, offset).split("\n").length,
})

const codeComments = ({ path, source }: { readonly path: string; readonly source: string }): SourceComment[] => {
  const { comments, errors } = parseSync(path, source)

  if (errors.length > 0) {
    throw new Error(`${path} does not parse, so its comments cannot be read: ${errors.map(({ message }) => message).join("; ")}`)
  }

  return comments.map(({ end, start, value }) => {
    const { column, line } = positionAt({ offset: start, source })

    return { column, endLine: positionAt({ offset: end, source }).line, line, text: value }
  })
}

const styleComments = ({ path, source }: { readonly path: string; readonly source: string }): SourceComment[] => {
  const comments: SourceComment[] = []

  parseStylesheet(source, { from: path }).walkComments((comment) => {
    const { end, start } = comment.rangeBy({})

    comments.push({ column: start.column, endLine: end.line, line: start.line, text: comment.text })
  })

  return comments
}

const yamlTokens = (token: unknown): zod.infer<typeof YAML_COMMENT>[] => {
  const comment = YAML_COMMENT.safeParse(token)

  if (comment.success) {
    return [comment.data]
  }

  const children = YAML_CHILDREN.safeParse(token)

  return children.success ? children.data.flatMap(yamlTokens) : []
}

const yamlComments = (source: string): SourceComment[] =>
  yamlTokens([...new Parser().parse(source)]).map((token) => {
    const { column, line } = positionAt({ offset: token.offset, source })

    return { column, endLine: line, line, text: token.source }
  })

export const commentsOf = ({ path, source }: { readonly path: string; readonly source: string }): SourceComment[] => {
  if (YAML_EXTENSION.test(path)) {
    return yamlComments(source)
  }

  return path.endsWith(STYLE_EXTENSION) ? styleComments({ path, source }) : codeComments({ path, source })
}

const pinnedActionLines = (source: string): Set<number> =>
  new Set(source.split("\n").flatMap((text, index) => (PINNED_ACTION.test(text) ? [index + 1] : [])))

const codeProblem = ({ comment, comments }: { readonly comment: SourceComment; readonly comments: readonly SourceComment[] }): string[] =>
  isLinkComment({ comment, comments }) ? [] : [COMMENT_MESSAGES[commentMessageId(comment.text)]]

export const commentProblems = ({ path, source }: { readonly path: string; readonly source: string }): string[] => {
  const comments = commentsOf({ path, source })
  const pinned = pinnedActionLines(source)
  const problemOf = (comment: SourceComment): string[] => {
    if (YAML_EXTENSION.test(path)) {
      return pinned.has(comment.line) ? [] : [YAML_COMMENT_MESSAGE]
    }

    return codeProblem({ comment, comments })
  }

  return comments.flatMap((comment) => problemOf(comment).map((message) => `${path}:${comment.line}:${comment.column}: ${message}`))
}

export const sourceFiles = (root = process.cwd()): string[] => {
  const { stdout } = spawnSync(
    systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }),
    [
      "ls-files",
      "-z",
      "--cached",
      "--others",
      "--exclude-standard",
      "--deduplicate",
      "--",
      ...SOURCE_PATTERNS.map((pattern) => `${NOT_GENERATED}${pattern}`),
    ],
    { cwd: root, encoding: "utf8" },
  )

  return stdout.split("\0").filter((path) => path.length > 0 && existsSync(join(root, path)))
}

export const checkComments = (root = process.cwd()): void => {
  const problems = sourceFiles(root).flatMap((path) => commentProblems({ path, source: readFileSync(join(root, path), "utf8") }))

  if (problems.length > 0) {
    console.error(problems.join("\n"))
    process.exitCode = FAILURE_EXIT_CODE
  }
}

await runProgram({ main: checkComments, meta: import.meta })
