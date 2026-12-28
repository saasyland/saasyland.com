import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { parse as parseStylesheet } from "postcss"
import { parseSync } from "vite/rolldown/utils"
import { Parser } from "yaml"
import type * as zod from "zod"

import { CHECKS } from "~/src/modules/_core/constants/checks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Lint } from "~/src/modules/_core/types/lint"
import { checksZodSchemas } from "~/src/modules/_core/zod/checks"

import { COMMENT_MESSAGES, commentMessageId, isLinkComment } from "~/src/lib/lint/code-style-plugin"
import { runProgram, systemExecutable } from "~/src/lib/programs/executables"
import { reportProblems } from "~/src/lib/programs/report-problems"

const STYLE_EXTENSION = ".css"
const YAML_EXTENSION = /\.ya?ml$/u
const NOT_GENERATED = ":(attr:!linguist-generated)"
const PINNED_ACTION = /^ *(?:- )?uses: [\w.-]+\/[\w./-]+@[\da-f]{40} # v\d+(?:\.\d+){0,2}$/u

type SourceComment = Lint["commentSpan"] & {
  readonly column: number
}

const positionAt = ({ offset, source }: { readonly offset: number; readonly source: string }): Pick<SourceComment, "column" | "line"> => ({
  column: offset - source.lastIndexOf("\n", offset - 1),
  line: source.slice(0, offset).split("\n").length,
})

const codeComments = ({ path, source }: { readonly path: string; readonly source: string }): SourceComment[] => {
  const { comments, errors } = parseSync(path, source)

  const [error] = errors

  if (error) {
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

const yamlTokens = (token: unknown): zod.infer<typeof checksZodSchemas.yamlComment>[] => {
  const comment = checksZodSchemas.yamlComment.safeParse(token)

  if (comment.success) {
    return [comment.data]
  }

  const children = checksZodSchemas.yamlChildren.safeParse(token)

  return children.success ? children.data.flatMap(yamlTokens) : []
}

const yamlComments = (source: string): SourceComment[] =>
  yamlTokens([...new Parser().parse(source)]).map((comment) => {
    const { column, line } = positionAt({ offset: comment.offset, source })

    return { column, endLine: line, line, text: comment.source }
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
      return pinned.has(comment.line) ? [] : [CHECKS.COMMENTS.YAML_MESSAGE]
    }

    return codeProblem({ comment, comments })
  }

  return comments.flatMap((comment) => problemOf(comment).map((message) => `${path}:${comment.line}:${comment.column}: ${message}`))
}

export const sourceFiles = (root = process.cwd()): string[] => {
  const { stdout } = spawnSync(
    systemExecutable({ name: PROGRAMS.SYSTEM.GIT }),
    [
      "ls-files",
      "-z",
      "--cached",
      "--others",
      "--exclude-standard",
      "--deduplicate",
      "--",
      ...CHECKS.COMMENTS.SOURCE_PATTERNS.map((pattern) => `${NOT_GENERATED}${pattern}`),
    ],
    { cwd: root, encoding: "utf8" },
  )

  return stdout.split("\0").filter((path) => Boolean(path) && existsSync(join(root, path)))
}

const PASSED = "✅ Every comment is one line that links to where its reason lives."

export const checkComments = (root = process.cwd()): void => {
  reportProblems({
    passed: PASSED,
    problems: sourceFiles(root).flatMap((path) => commentProblems({ path, source: readFileSync(join(root, path), "utf8") })),
  })
}

runProgram({ main: checkComments, meta: import.meta })
