import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { parse as parseStylesheet } from "postcss"
import { parseSync } from "vite/rolldown/utils"
import { CST, Lexer } from "yaml"

import { CHECKS } from "~/src/modules/_core/constants/checks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { runProgram, systemExecutable } from "~/src/lib/programs/executables"
import { reportProblems } from "~/src/lib/programs/report-problems"

const STYLE_EXTENSION = ".css"
const YAML_EXTENSION = /\.ya?ml$/u
const YAML_MARKERS: ReadonlySet<string> = new Set([CST.DOCUMENT, CST.FLOW_END, CST.SCALAR])
const NOT_GENERATED = ":(attr:!linguist-generated)"
const PINNED_ACTION = /^ *(?:- )?uses: [\w.-]+\/[\w./-]+@[\da-f]{40} # v\d+(?:\.\d+){0,2}$/u

const DIRECTIVE =
  /(?:^[\s*]*(?:@ts-(?:expect-error|ignore|nocheck)|(?:eslint|oxlint)-disable))|\b(?:istanbul|[cv]8|node:coverage)\s+ignore\b/u
const TASK_MARKER = /\b(?:FIXME|HACK|TODO|XXX)\b/u
const LINK_COMMENT = new RegExp(String.raw`^(?:[\p{L}\p{N}'’,.:-]+ ){0,${CHECKS.COMMENTS.LINK_WORDS}}(?:https://|/docs/)\S+$`, "u")

interface SourceComment {
  readonly column: number
  readonly endLine: number
  readonly line: number
  readonly text: string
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

const yamlComments = (source: string): SourceComment[] => {
  const lexemes = [...new Lexer().lex(source)]
  let end = 0

  return lexemes.flatMap((text, index) => {
    const offset = end
    end += YAML_MARKERS.has(text) ? 0 : text.length

    if (CST.tokenType(text) === "comment" && lexemes[index - 1] !== CST.SCALAR) {
      const { column, line } = positionAt({ offset, source })

      return [{ column, endLine: line, line, text }]
    }

    return []
  })
}

export const commentsOf = ({ path, source }: { readonly path: string; readonly source: string }): SourceComment[] => {
  if (YAML_EXTENSION.test(path)) {
    return yamlComments(source)
  }

  return path.endsWith(STYLE_EXTENSION) ? styleComments({ path, source }) : codeComments({ path, source })
}

const pinnedActionLines = (source: string): Set<number> =>
  new Set(source.split("\n").flatMap((text, index) => (PINNED_ACTION.test(text) ? [index + 1] : [])))

const codeProblem = ({ comment, comments }: { readonly comment: SourceComment; readonly comments: readonly SourceComment[] }): string[] => {
  const { endLine, line, text } = comment

  if (DIRECTIVE.test(text)) {
    return [CHECKS.COMMENTS.DIRECTIVE_MESSAGE]
  }

  const isLink = line === endLine && !TASK_MARKER.test(text) && LINK_COMMENT.test(text.trim())
  const standsAlone = comments.every((other) => other === comment || other.endLine < line - 1 || other.line > endLine + 1)

  return isLink && standsAlone ? [] : [CHECKS.COMMENTS.MESSAGE]
}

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
