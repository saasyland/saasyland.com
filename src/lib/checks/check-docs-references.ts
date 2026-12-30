import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs"
import { join, posix } from "node:path"
import process from "node:process"

import { CHECKS } from "~/src/modules/_core/constants/checks"
import type { Checks } from "~/src/modules/_core/types/checks"
import { checksZodSchemas } from "~/src/modules/_core/zod/checks"

import { codeBlocksOf, gitOutput, trackedFiles } from "~/src/lib/checks/docs-checks"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { decodeUri } from "~/src/lib/encoding/decode-uri"
import { runProgram } from "~/src/lib/programs/executables"
import { readJson } from "~/src/lib/programs/read-json"
import { reportProblems } from "~/src/lib/programs/report-problems"

import { APP_GITHUB_OWNER, APP_GITHUB_URL } from "~/src/presentation/branding"

interface ProseFile {
  readonly file: string
  readonly source: string
}

const CONTENT = "content"
const MARKDOWN = ".md"
const SEPARATOR = "/"
const IMPORT_PREFIX = "~/"
const BACKTICK = "`"
const CURRENT_FOLDER = "./"
const PARENT_FOLDER = ".."
const PARENT_PREFIX = "../"
const TEMPLATE = "${"
const IGNORE_PROBE = "probe"
const FOLDER_PREFIX_SEGMENTS = 2

const PROSE_FILE = new RegExp(String.raw`^${CONTENT}\/(?:docs|blog)\/.+\.mdx$|\.md$`, "u")
const NOT_CODE_FOLDER = new RegExp(String.raw`^(?:${CONTENT}|messages|public)\/`, "u")
const NOT_CODE_EXTENSION = /\.(?:avif|gif|ico|jpe?g|lock|mdx?|mp4|pdf|png|svg|ttf|webm|webp|woff2?)$/u
const DECLARATION = /\.d\.[cm]?ts$/u
const INLINE_CODE = /(?<!`)`[^`\n]+`(?!`)/gu
const TITLE = /(?<=\btitle=")[^"]+/u
const RELATIVE_LINK = /(?<=\]\()[^)\s#?]+/gu
const LINK_SCHEME = /^(?:[a-z][\w+.-]*:|[#/<])/u
const REPOSITORY_LINK = new RegExp(String.raw`(?<=${RegExp.escape(APP_GITHUB_URL)}\/(?:blob|tree)\/[\w.-]+\/)[^\s)#?"'>\u0060]+`, "gu")
const TOKEN_SEPARATOR = /[\s"'\u0060()[\]=;|&!?]+/u
const LINE_NUMBERS = /^\d[\d-]*$/u
const TOKEN_PUNCTUATION = ",.:;"
const PATH = /^(?:~\/|\.\.?\/)*[\p{L}\p{N}_.$@%+*<>{},-]+(?:\/[\p{L}\p{N}_.$@%+*<>{},-]*)+$/u
const SCRIPT = /(?<=\bbun run )[a-z][\w-]*(?::[\w<>*-]+)*(?![\w./])/gu
const CONSTANT = /^[A-Z][A-Z\d]*(?:_[A-Z\d]+)+(?=(?:\.[A-Za-z_$][\w$]*)*(?:\(\))?$)/u
const FILE_NAME_ENDING = /\.[a-z]+$/u
const WORD = /[A-Za-z_$][\w$]*/gu
const ASCII = /^[!-~]+$/u
const ELLIPSIS = /(?:^|\/)\.{2,}(?:\/|$)/u
const BRACES = /[{}]/gu
const PATTERN = /[<{*]/u
const PATTERN_PART = /<[\w-]+>|\{[\w,.*-]+\}|\*\*?/gu
const SCRIPT_PATTERN = /[<*]/u
const SHELL_LANGUAGES: ReadonlySet<string> = new Set(["bash", "sh", "shell", "zsh"])
const OUTPUT_LANGUAGES: ReadonlySet<string> = new Set(["", "console", "log", "output", "text", "txt"])

const segmentsOf = (path: string): string[] => path.split(SEPARATOR)

const leavesItsFolder = (path: string): boolean => segmentsOf(path).includes(PARENT_FOLDER)

const withoutTrailing = ({ characters, text }: { readonly characters: string; readonly text: string }): string => {
  let end = text.length

  while (end > 0 && characters.includes(text.charAt(end - 1))) {
    end -= 1
  }

  return text.slice(0, end)
}

const withoutLineNumbers = (token: string): string => {
  const colon = token.lastIndexOf(":")

  return colon > 0 && LINE_NUMBERS.test(token.slice(colon + 1)) ? token.slice(0, colon) : token
}

const tokenOf = (text: string): string => {
  const anchor = text.indexOf("#")

  return withoutTrailing({ characters: TOKEN_PUNCTUATION, text: withoutLineNumbers(anchor > 0 ? text.slice(0, anchor) : text) })
}

const folderOf = (path: string): string => path.slice(0, Math.max(path.lastIndexOf(SEPARATOR), 0))

const foldersOf = (file: string): string[] => [...file.matchAll(/\//gu)].map(({ index }) => file.slice(0, index))

const stemsOf = (file: string): string[] => {
  const folder = file.slice(0, file.lastIndexOf(SEPARATOR) + 1)
  const name = file.slice(folder.length)

  return [...name.matchAll(/\./gu)].filter(({ index }) => index > 0).map(({ index }) => `${folder}${name.slice(0, index)}`)
}

const suffixesOf = (path: string): string[] => [path, ...[...path.matchAll(/\//gu)].map(({ index }) => path.slice(index + 1))]

export const repositoryOf = ({
  files,
  ignored,
  scripts,
  words,
}: {
  files: readonly string[]
  ignored: ReadonlySet<string>
  scripts: readonly string[]
  words: ReadonlySet<string>
}): Checks["repository"] => {
  const folders = new Set(files.flatMap((file) => foldersOf(file)))
  const entries = [...new Set([...files, ...folders, ...files.flatMap((file) => stemsOf(file))])]

  return {
    entries,
    entrySet: new Set(entries),
    folders,
    ignored,
    names: new Set(entries.flatMap((entry) => suffixesOf(entry))),
    scripts,
    words,
  }
}

const partPattern = (part: string): string => {
  if (part === "**") {
    return ".*"
  }

  if (part.includes(",")) {
    const choices = part
      .replaceAll(BRACES, "")
      .split(",")
      .map((choice) => RegExp.escape(choice).replaceAll(String.raw`\*`, "[^/]*"))

    return `(?:${choices.join("|")})`
  }

  return "[^/]+"
}

const patternOf = ({ pattern, rooted }: { readonly pattern: string; readonly rooted: boolean }): RegExp => {
  const parts = [...pattern.matchAll(PATTERN_PART)].map(([part]) => partPattern(part))
  const body = pattern
    .split(PATTERN_PART)
    .map((literal, index) => `${RegExp.escape(literal)}${parts[index] ?? ""}`)
    .join("")

  return new RegExp(`${rooted ? "^" : "(?:^|/)"}${body}$`, "u")
}

const topFolderOf = (path: string): string => path.split(SEPARATOR, 1).join("")

const isRooted = ({ path, repository }: { readonly path: string; readonly repository: Checks["repository"] }): boolean =>
  repository.folders.has(topFolderOf(path))

const exists = ({ path, repository }: { readonly path: string; readonly repository: Checks["repository"] }): boolean => {
  const rooted = isRooted({ path, repository })

  if (PATTERN.test(path)) {
    const pattern = patternOf({ pattern: path, rooted })

    return repository.entries.some((entry) => pattern.test(entry))
  }

  return rooted ? repository.entrySet.has(path) : repository.names.has(path)
}

const resolvedFrom = ({ file, path }: { readonly file: string; readonly path: string }): string[] =>
  file.endsWith(MARKDOWN) && file.includes(SEPARATOR) ? [path, posix.join(folderOf(file), path)] : [path]

const isReadable = ({ name, repository }: { readonly name: string; readonly repository: Checks["repository"] }): boolean =>
  ASCII.test(name) && !name.includes(TEMPLATE) && !ELLIPSIS.test(name) && !repository.ignored.has(name)

const isRepositoryPath = ({
  pick: { context, name },
  repository,
}: {
  readonly pick: Pick<Checks["reference"], "context" | "name">
  readonly repository: Checks["repository"]
}): boolean => {
  if (context === CHECKS.PATH_CONTEXT.LINK) {
    return true
  }

  if (isRooted({ path: name, repository })) {
    return context === CHECKS.PATH_CONTEXT.IMPORT || exists({ path: folderOf(name), repository })
  }

  const segments = segmentsOf(name)
  const prefix = segments.slice(0, FOLDER_PREFIX_SEGMENTS).join(SEPARATOR)

  return (
    context === CHECKS.PATH_CONTEXT.TEXT &&
    segments.length > FOLDER_PREFIX_SEGMENTS &&
    !PATTERN.test(prefix) &&
    repository.names.has(prefix)
  )
}

const scriptExists = ({ name, repository }: { readonly name: string; readonly repository: Checks["repository"] }): boolean => {
  const [prefix = ""] = name.split(SCRIPT_PATTERN)

  return name === prefix ? repository.scripts.includes(name) : repository.scripts.some((script) => script.startsWith(prefix))
}

export const isMissing = ({
  file,
  reference,
  repository,
}: {
  readonly file: string
  readonly reference: Checks["reference"]
  readonly repository: Checks["repository"]
}): boolean => {
  if (reference.kind === CHECKS.REFERENCE_KIND.SCRIPT) {
    return !scriptExists({ name: reference.name, repository })
  }

  if (reference.kind === CHECKS.REFERENCE_KIND.CONSTANT) {
    return !repository.words.has(reference.name)
  }

  const name =
    file.endsWith(MARKDOWN) && reference.name.startsWith(PARENT_PREFIX) ? posix.join(folderOf(file), reference.name) : reference.name

  return (
    isReadable({ name, repository }) &&
    isRepositoryPath({ pick: { context: reference.context, name }, repository }) &&
    !resolvedFrom({ file, path: name }).some((path) => exists({ path, repository }))
  )
}

const pathName = (token: string): string => {
  const path = withoutTrailing({ characters: SEPARATOR, text: token })

  if (path.startsWith(IMPORT_PREFIX)) {
    return path.slice(IMPORT_PREFIX.length)
  }

  return path.startsWith(CURRENT_FOLDER) ? path.slice(CURRENT_FOLDER.length) : path
}

const pathReferences = ({ line, text }: Checks["proseLine"]): Checks["reference"][] =>
  text
    .split(TOKEN_SEPARATOR)
    .map((token) => tokenOf(token))
    .filter((token) => PATH.test(token))
    .map((token) => ({
      context: token.startsWith(IMPORT_PREFIX) ? CHECKS.PATH_CONTEXT.IMPORT : CHECKS.PATH_CONTEXT.TEXT,
      kind: CHECKS.REFERENCE_KIND.PATH,
      line,
      name: pathName(token),
    }))

const scriptReferences = ({ line, text }: Checks["proseLine"]): Checks["reference"][] =>
  [...text.matchAll(SCRIPT)].map(([name]) => ({ context: CHECKS.PATH_CONTEXT.TEXT, kind: CHECKS.REFERENCE_KIND.SCRIPT, line, name }))

const constantReferences = ({ line, text }: Checks["proseLine"]): Checks["reference"][] => {
  const code = text.trim()

  if (FILE_NAME_ENDING.test(code)) {
    return []
  }

  return [...(CONSTANT.exec(code) ?? [])].map((name) => ({
    context: CHECKS.PATH_CONTEXT.TEXT,
    kind: CHECKS.REFERENCE_KIND.CONSTANT,
    line,
    name,
  }))
}

const bodyReferences = ({
  bodyLine,
  shell,
}: {
  readonly bodyLine: Checks["proseLine"]
  readonly shell: boolean
}): Checks["reference"][] => {
  const paths = pathReferences(bodyLine).filter((reference) => shell || reference.context === CHECKS.PATH_CONTEXT.IMPORT)

  return [...paths, ...scriptReferences(bodyLine)]
}

const codeBlockReferences = ({ info, line, lines }: Checks["codeBlock"]): Checks["reference"][] => {
  const [language = ""] = info.split(/\s/u)
  const titled = [...(TITLE.exec(info) ?? [])].map((name) => ({
    context: CHECKS.PATH_CONTEXT.LINK,
    kind: CHECKS.REFERENCE_KIND.PATH,
    line,
    name,
  }))

  if (OUTPUT_LANGUAGES.has(language)) {
    return titled
  }

  const shell = SHELL_LANGUAGES.has(language)
  const body = lines.flatMap((text, index) => bodyReferences({ bodyLine: { line: line + index + 1, text }, shell }))

  return [...titled, ...body]
}

const codeReferences = (code: Checks["proseLine"]): Checks["reference"][] => [
  ...constantReferences(code),
  ...pathReferences(code),
  ...scriptReferences(code),
]

const inlineReferences = ({ line, text }: Checks["proseLine"]): Checks["reference"][] =>
  [...text.matchAll(INLINE_CODE)].flatMap(([code]) => codeReferences({ line, text: code.slice(BACKTICK.length, -BACKTICK.length) }))

const relativeLinks = ({ file, text }: { readonly file: string; readonly text: string }): string[] =>
  [...text.matchAll(RELATIVE_LINK)].flatMap(([target]) => (LINK_SCHEME.test(target) ? [] : [posix.join(folderOf(file), target)]))

const linkReferences = ({
  file,
  proseLine: { line, text },
}: {
  readonly file: string
  readonly proseLine: Checks["proseLine"]
}): Checks["reference"][] => {
  const relative = file.endsWith(MARKDOWN) ? relativeLinks({ file, text }) : []
  const linked = [...text.matchAll(REPOSITORY_LINK)].map(([path]) => path)

  return [...relative, ...linked].map((path) => ({
    context: CHECKS.PATH_CONTEXT.LINK,
    kind: CHECKS.REFERENCE_KIND.PATH,
    line,
    name: withoutTrailing({ characters: SEPARATOR, text: decodeUri(path) }),
  }))
}

const isLink = ({ context, kind }: Checks["reference"]): boolean =>
  kind === CHECKS.REFERENCE_KIND.PATH && context !== CHECKS.PATH_CONTEXT.TEXT

export const referencesOf = ({ file, source }: ProseFile): Checks["reference"][] => {
  const { blocks, prose } = codeBlocksOf(source)
  const references = [
    ...blocks.flatMap((block) => codeBlockReferences(block)),
    ...prose.flatMap((line) => inlineReferences(line)),
    ...prose.flatMap((line) => linkReferences({ file, proseLine: line })),
  ]

  if (CHECKS.LINKS_ONLY_PREFIXES.some((prefix) => file.startsWith(prefix))) {
    return references.filter((reference) => isLink(reference))
  }

  return references
}

const MISSING: Readonly<Record<Checks["referenceKind"], string>> = {
  [CHECKS.REFERENCE_KIND.CONSTANT]: "which the code does not define",
  [CHECKS.REFERENCE_KIND.PATH]: "which the repository does not have",
  [CHECKS.REFERENCE_KIND.SCRIPT]: "which package.json does not define",
}

const problemsIn = ({
  file,
  references,
  repository,
}: {
  readonly file: string
  readonly references: readonly Checks["reference"][]
  readonly repository: Checks["repository"]
}): string[] =>
  references
    .filter((reference) => isMissing({ file, reference, repository }))
    .map(({ kind, line, name }) => `${file}:${line} names the ${kind} ${name}, ${MISSING[kind]}`)

export const referenceProblems = ({
  prose,
  repository,
}: {
  readonly prose: ProseFile
  readonly repository: Checks["repository"]
}): string[] => problemsIn({ file: prose.file, references: referencesOf(prose), repository })

export const ignoreProbes = ({
  folders,
  references,
}: {
  readonly folders: ReadonlySet<string>
  readonly references: readonly Checks["reference"][]
}): string[] => {
  const names = references
    .filter(({ kind, name }) => kind === CHECKS.REFERENCE_KIND.PATH && ASCII.test(name) && !leavesItsFolder(name))
    .map(({ name }) => name)
    .filter((name) => folders.has(topFolderOf(name)))

  return [...new Set(names)].flatMap((name) => [name, `${name}${SEPARATOR}${IGNORE_PROBE}`])
}

export const ignoredPaths = (output: string): Set<string> =>
  new Set(
    output
      .split("\n")
      .filter(Boolean)
      .map((line) => (line.endsWith(`${SEPARATOR}${IGNORE_PROBE}`) ? folderOf(line) : line)),
  )

export const topFoldersOf = (files: readonly string[]): Set<string> => new Set(files.flatMap((file) => foldersOf(file).slice(0, 1)))

export const wordsOf = (sources: readonly string[]): Set<string> => new Set(sources.flatMap((source) => source.match(WORD) ?? []))

export const isCodeFile = (file: string): boolean => !NOT_CODE_FOLDER.test(file) && !NOT_CODE_EXTENSION.test(file)

export const isProseFile = (file: string): boolean => PROSE_FILE.test(file)

const textOf = (path: string): string => readFileSync(path, "utf8")

export const gitIgnored = ({ probes, root }: { readonly probes: readonly string[]; readonly root: string }): Set<string> =>
  ignoredPaths(gitOutput({ args: ["check-ignore", "--no-index", "--stdin"], input: probes.join("\n"), root }))

const declarationsIn = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && DECLARATION.test(entry.name))
    .map((entry) => textOf(join(entry.parentPath, entry.name)))

export const ownPackageDeclarations = (root: string): string[] => {
  const scope = join(root, "node_modules", `@${APP_GITHUB_OWNER}`)

  return existsSync(scope) ? readdirSync(scope).flatMap((name) => declarationsIn(join(scope, name))) : []
}

export const packageScripts = (root: string): string[] =>
  Object.keys(readJson({ path: join(root, "package.json"), schema: checksZodSchemas.packageManifest }).scripts)

export const proseFiles = ({ files, root }: { readonly files: readonly string[]; readonly root: string }): ProseFile[] =>
  files
    .filter((file) => isProseFile(file))
    .toSorted(codeUnitOrder)
    .map((file) => ({ file, source: textOf(join(root, file)) }))

export const docsReferenceProblems = (root: string): string[] => {
  const files = trackedFiles(root)
  const prose = proseFiles({ files, root }).map((file) => ({ file: file.file, references: referencesOf(file) }))
  const probes = ignoreProbes({ folders: topFoldersOf(files), references: prose.flatMap(({ references }) => references) })
  const code = files
    .filter((file) => isCodeFile(file) && !lstatSync(join(root, file)).isSymbolicLink())
    .map((file) => textOf(join(root, file)))
  const repository = repositoryOf({
    files,
    ignored: gitIgnored({ probes, root }),
    scripts: packageScripts(root),
    words: wordsOf([...code, ...ownPackageDeclarations(root)]),
  })

  return prose.flatMap(({ file, references }) => problemsIn({ file, references, repository }))
}

export const checkDocsReferences = (root = process.cwd()): void => {
  reportProblems({ passed: CHECKS.PASSED.DOCS_REFERENCES, problems: docsReferenceProblems(root) })
}

runProgram({ main: checkDocsReferences, meta: import.meta })
