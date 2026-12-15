import { spawnSync } from "node:child_process"
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs"
import { join, posix } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/lib/executables"
import { codeUnitOrder } from "~/src/lib/sort-order"

import { FAILURE_EXIT_CODE } from "~/scripts/run-command"
import { APP_GITHUB_OWNER, APP_GITHUB_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const REFERENCE_KIND = { CONSTANT: "constant", PATH: "path", SCRIPT: "script" } as const

export type ReferenceKind = (typeof REFERENCE_KIND)[keyof typeof REFERENCE_KIND]

export const PATH_CONTEXT = { IMPORT: "import", LINK: "link", TEXT: "text" } as const

export type PathContext = (typeof PATH_CONTEXT)[keyof typeof PATH_CONTEXT]

export interface Reference {
  readonly context: PathContext
  readonly kind: ReferenceKind
  readonly line: number
  readonly name: string
}

export interface Repository {
  readonly entries: readonly string[]
  readonly entrySet: ReadonlySet<string>
  readonly folders: ReadonlySet<string>
  readonly ignored: ReadonlySet<string>
  readonly names: ReadonlySet<string>
  readonly scripts: readonly string[]
  readonly words: ReadonlySet<string>
}

export interface ProseFile {
  readonly file: string
  readonly source: string
}

interface CodeBlock {
  readonly info: string
  readonly line: number
  readonly lines: readonly string[]
}

interface ProseLine {
  readonly line: number
  readonly text: string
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
const NOT_OPEN = -1
const NOTHING_IGNORED_STATUS = 1
const GIT_OUTPUT_BYTES = 268_435_456

export const LINKS_ONLY_PREFIXES: readonly string[] = [`${CONTENT}${ROUTES.BLOG.INDEX}/`, `${CONTENT}${ROUTES.DOCS.CLI}/`]

const PROSE_FILE = new RegExp(String.raw`^${CONTENT}\/(?:docs|blog)\/.+\.mdx$|\.md$`, "u")
const NOT_CODE_FOLDER = new RegExp(String.raw`^(?:${CONTENT}|messages|public)\/`, "u")
const NOT_CODE_EXTENSION = /\.(?:avif|gif|ico|jpe?g|lock|mdx?|mp4|pdf|png|svg|ttf|webm|webp|woff2?)$/u
const DECLARATION = /\.d\.[cm]?ts$/u
const FENCE = /^(?:`{3,}|~{3,})/u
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

const withoutTrailing = (text: string, characters: string): string => {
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

  return withoutTrailing(withoutLineNumbers(anchor > 0 ? text.slice(0, anchor) : text), TOKEN_PUNCTUATION)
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
}): Repository => {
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

  if (!part.includes(",")) {
    return "[^/]+"
  }

  const choices = part
    .replaceAll(BRACES, "")
    .split(",")
    .map((choice) => RegExp.escape(choice).replaceAll(String.raw`\*`, "[^/]*"))

  return `(?:${choices.join("|")})`
}

const patternOf = (pattern: string, rooted: boolean): RegExp => {
  const parts = [...pattern.matchAll(PATTERN_PART)].map(([part]) => partPattern(part))
  const body = pattern
    .split(PATTERN_PART)
    .map((literal, index) => `${RegExp.escape(literal)}${parts[index] ?? ""}`)
    .join("")

  return new RegExp(`${rooted ? "^" : "(?:^|/)"}${body}$`, "u")
}

const topFolderOf = (path: string): string => path.split(SEPARATOR, 1).join("")

const isRooted = (repository: Repository, path: string): boolean => repository.folders.has(topFolderOf(path))

const exists = (repository: Repository, path: string): boolean => {
  const rooted = isRooted(repository, path)

  if (PATTERN.test(path)) {
    const pattern = patternOf(path, rooted)

    return repository.entries.some((entry) => pattern.test(entry))
  }

  return rooted ? repository.entrySet.has(path) : repository.names.has(path)
}

const resolvedFrom = (file: string, path: string): string[] => {
  const folder = folderOf(file)

  return file.endsWith(MARKDOWN) && folder.length > 0 ? [path, posix.join(folder, path)] : [path]
}

const isReadable = (repository: Repository, name: string): boolean =>
  ASCII.test(name) && !name.includes(TEMPLATE) && !ELLIPSIS.test(name) && !repository.ignored.has(name)

const isRepositoryPath = (repository: Repository, { context, name }: Pick<Reference, "context" | "name">): boolean => {
  if (context === PATH_CONTEXT.LINK) {
    return true
  }

  if (isRooted(repository, name)) {
    return context === PATH_CONTEXT.IMPORT || exists(repository, folderOf(name))
  }

  const segments = segmentsOf(name)
  const prefix = segments.slice(0, FOLDER_PREFIX_SEGMENTS).join(SEPARATOR)

  return context === PATH_CONTEXT.TEXT && segments.length > FOLDER_PREFIX_SEGMENTS && !PATTERN.test(prefix) && repository.names.has(prefix)
}

const scriptExists = (repository: Repository, name: string): boolean => {
  const [prefix = ""] = name.split(SCRIPT_PATTERN)

  return name === prefix ? repository.scripts.includes(name) : repository.scripts.some((script) => script.startsWith(prefix))
}

export const isMissing = (repository: Repository, file: string, reference: Reference): boolean => {
  if (reference.kind === REFERENCE_KIND.SCRIPT) {
    return !scriptExists(repository, reference.name)
  }

  if (reference.kind === REFERENCE_KIND.CONSTANT) {
    return !repository.words.has(reference.name)
  }

  const name =
    file.endsWith(MARKDOWN) && reference.name.startsWith(PARENT_PREFIX) ? posix.join(folderOf(file), reference.name) : reference.name

  return (
    isReadable(repository, name) &&
    isRepositoryPath(repository, { context: reference.context, name }) &&
    !resolvedFrom(file, name).some((path) => exists(repository, path))
  )
}

const pathName = (token: string): string => {
  const path = withoutTrailing(token, SEPARATOR)

  if (path.startsWith(IMPORT_PREFIX)) {
    return path.slice(IMPORT_PREFIX.length)
  }

  return path.startsWith(CURRENT_FOLDER) ? path.slice(CURRENT_FOLDER.length) : path
}

const pathReferences = ({ line, text }: ProseLine): Reference[] =>
  text
    .split(TOKEN_SEPARATOR)
    .map((token) => tokenOf(token))
    .filter((token) => PATH.test(token))
    .map((token) => ({
      context: token.startsWith(IMPORT_PREFIX) ? PATH_CONTEXT.IMPORT : PATH_CONTEXT.TEXT,
      kind: REFERENCE_KIND.PATH,
      line,
      name: pathName(token),
    }))

const scriptReferences = ({ line, text }: ProseLine): Reference[] =>
  [...text.matchAll(SCRIPT)].map(([name]) => ({ context: PATH_CONTEXT.TEXT, kind: REFERENCE_KIND.SCRIPT, line, name }))

const constantReferences = ({ line, text }: ProseLine): Reference[] => {
  const code = text.trim()

  if (FILE_NAME_ENDING.test(code)) {
    return []
  }

  return [...(CONSTANT.exec(code) ?? [])].map((name) => ({ context: PATH_CONTEXT.TEXT, kind: REFERENCE_KIND.CONSTANT, line, name }))
}

const closes = (fence: string, text: string): boolean => {
  const marker = text.trim()

  return marker.startsWith(fence) && marker.replaceAll(fence.charAt(0), "").length === 0
}

interface OpenBlock {
  readonly fence: string
  readonly info: string
  readonly start: number
}

const CLOSED: OpenBlock = { fence: "", info: "", start: NOT_OPEN }

export const codeBlocksOf = (source: string): { blocks: CodeBlock[]; prose: ProseLine[] } => {
  const lines = source.split("\n")
  const blocks: CodeBlock[] = []
  const prose: ProseLine[] = []
  let open = CLOSED

  for (const [index, text] of lines.entries()) {
    const [marker = ""] = FENCE.exec(text.trimStart()) ?? []

    if (open === CLOSED && marker.length === 0) {
      prose.push({ line: index + 1, text })
    } else if (open === CLOSED) {
      open = { fence: marker, info: text.trimStart().slice(marker.length).trim(), start: index }
    } else if (closes(open.fence, text)) {
      blocks.push({ info: open.info, line: open.start + 1, lines: lines.slice(open.start + 1, index) })
      open = CLOSED
    }
  }

  return { blocks, prose }
}

const bodyReferences = (bodyLine: ProseLine, shell: boolean): Reference[] => {
  const paths = pathReferences(bodyLine).filter((reference) => shell || reference.context === PATH_CONTEXT.IMPORT)

  return [...paths, ...scriptReferences(bodyLine)]
}

const codeBlockReferences = ({ info, line, lines }: CodeBlock): Reference[] => {
  const [language = ""] = info.split(/\s/u)
  const titled = [...(TITLE.exec(info) ?? [])].map((name) => ({ context: PATH_CONTEXT.LINK, kind: REFERENCE_KIND.PATH, line, name }))

  if (OUTPUT_LANGUAGES.has(language)) {
    return titled
  }

  const shell = SHELL_LANGUAGES.has(language)
  const body = lines.flatMap((text, index) => bodyReferences({ line: line + index + 1, text }, shell))

  return [...titled, ...body]
}

const codeReferences = (code: ProseLine): Reference[] => [...constantReferences(code), ...pathReferences(code), ...scriptReferences(code)]

const inlineReferences = ({ line, text }: ProseLine): Reference[] =>
  [...text.matchAll(INLINE_CODE)].flatMap(([code]) => codeReferences({ line, text: code.slice(BACKTICK.length, -BACKTICK.length) }))

const relativeLinks = (file: string, text: string): string[] =>
  [...text.matchAll(RELATIVE_LINK)].flatMap(([target]) => (LINK_SCHEME.test(target) ? [] : [posix.join(folderOf(file), target)]))

const linkReferences = (file: string, { line, text }: ProseLine): Reference[] => {
  const relative = file.endsWith(MARKDOWN) ? relativeLinks(file, text) : []
  const linked = [...text.matchAll(REPOSITORY_LINK)].map(([path]) => path)

  return [...relative, ...linked].map((path) => ({
    context: PATH_CONTEXT.LINK,
    kind: REFERENCE_KIND.PATH,
    line,
    name: withoutTrailing(decodeURIComponent(path), SEPARATOR),
  }))
}

const isLink = ({ context, kind }: Reference): boolean => kind === REFERENCE_KIND.PATH && context !== PATH_CONTEXT.TEXT

export const referencesOf = ({ file, source }: ProseFile): Reference[] => {
  const { blocks, prose } = codeBlocksOf(source)
  const references = [
    ...blocks.flatMap((block) => codeBlockReferences(block)),
    ...prose.flatMap((line) => inlineReferences(line)),
    ...prose.flatMap((line) => linkReferences(file, line)),
  ]

  return LINKS_ONLY_PREFIXES.some((prefix) => file.startsWith(prefix)) ? references.filter((reference) => isLink(reference)) : references
}

const MISSING: Readonly<Record<ReferenceKind, string>> = {
  [REFERENCE_KIND.CONSTANT]: "which the code does not define",
  [REFERENCE_KIND.PATH]: "which the repository does not have",
  [REFERENCE_KIND.SCRIPT]: "which package.json does not define",
}

const problemsIn = (repository: Repository, file: string, references: readonly Reference[]): string[] =>
  references
    .filter((reference) => isMissing(repository, file, reference))
    .map(({ kind, line, name }) => `${file}:${String(line)} names the ${kind} ${name}, ${MISSING[kind]}`)

export const referenceProblems = (repository: Repository, prose: ProseFile): string[] =>
  problemsIn(repository, prose.file, referencesOf(prose))

export const ignoreProbes = (folders: ReadonlySet<string>, references: readonly Reference[]): string[] => {
  const names = references
    .filter(({ kind, name }) => kind === REFERENCE_KIND.PATH && ASCII.test(name) && !segmentsOf(name).includes(PARENT_FOLDER))
    .map(({ name }) => name)
    .filter((name) => folders.has(topFolderOf(name)))

  return [...new Set(names)].flatMap((name) => [name, `${name}${SEPARATOR}${IGNORE_PROBE}`])
}

export const ignoredPaths = (output: string): Set<string> =>
  new Set(
    output
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => (line.endsWith(`${SEPARATOR}${IGNORE_PROBE}`) ? folderOf(line) : line)),
  )

export const topFoldersOf = (files: readonly string[]): Set<string> => new Set(files.flatMap((file) => foldersOf(file).slice(0, 1)))

export const wordsOf = (sources: readonly string[]): Set<string> => new Set(sources.flatMap((source) => source.match(WORD) ?? []))

export const isCodeFile = (file: string): boolean => !NOT_CODE_FOLDER.test(file) && !NOT_CODE_EXTENSION.test(file)

export const isProseFile = (file: string): boolean => PROSE_FILE.test(file)

const git = ({ args, input = "", root }: { args: readonly string[]; input?: string; root: string }): string => {
  const { status, stderr, stdout } = spawnSync(systemExecutable(SYSTEM_EXECUTABLE.GIT), args, {
    cwd: root,
    encoding: "utf8",
    input,
    maxBuffer: GIT_OUTPUT_BYTES,
  })

  if (status !== 0 && status !== NOTHING_IGNORED_STATUS) {
    throw new Error(`git ${args.join(" ")} failed: ${stderr}`)
  }

  return stdout
}

const textOf = (path: string): string => readFileSync(path, "utf8")

export const trackedFiles = (root: string): string[] =>
  git({ args: ["ls-files", "-z"], root })
    .split("\0")
    .filter((file) => file.length > 0)

export const gitIgnored = (root: string, probes: readonly string[]): Set<string> =>
  ignoredPaths(git({ args: ["check-ignore", "--no-index", "--stdin"], input: probes.join("\n"), root }))

const declarationsIn = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && DECLARATION.test(entry.name))
    .map((entry) => textOf(join(entry.parentPath, entry.name)))

export const ownPackageDeclarations = (root: string): string[] => {
  const scope = join(root, "node_modules", `@${APP_GITHUB_OWNER}`)

  return existsSync(scope) ? readdirSync(scope).flatMap((name) => declarationsIn(join(scope, name))) : []
}

const MANIFEST = zod.object({ scripts: zod.record(zod.string(), zod.string()) })

export const packageScripts = (root: string): string[] => {
  const manifest: unknown = JSON.parse(textOf(join(root, "package.json")))

  return Object.keys(MANIFEST.parse(manifest).scripts)
}

export const proseFiles = (root: string, files: readonly string[]): ProseFile[] =>
  files
    .filter((file) => isProseFile(file))
    .toSorted(codeUnitOrder)
    .map((file) => ({ file, source: textOf(join(root, file)) }))

export const docsReferenceProblems = (root: string): string[] => {
  const files = trackedFiles(root)
  const prose = proseFiles(root, files).map((file) => ({ file: file.file, references: referencesOf(file) }))
  const probes = ignoreProbes(
    topFoldersOf(files),
    prose.flatMap(({ references }) => references),
  )
  const code = files
    .filter((file) => isCodeFile(file) && !lstatSync(join(root, file)).isSymbolicLink())
    .map((file) => textOf(join(root, file)))
  const repository = repositoryOf({
    files,
    ignored: gitIgnored(root, probes),
    scripts: packageScripts(root),
    words: wordsOf([...code, ...ownPackageDeclarations(root)]),
  })

  return prose.flatMap(({ file, references }) => problemsIn(repository, file, references))
}

export const PASSED = "✅ Docs pages, blog posts and Markdown files name only paths, scripts and constants that the repository has."

export const reportedStatus = ({ passed, problems }: { passed: string; problems: readonly string[] }): number => {
  if (problems.length > 0) {
    console.error(problems.join("\n"))

    return FAILURE_EXIT_CODE
  }

  console.log(passed)

  return 0
}

if (import.meta.main) {
  process.exitCode = reportedStatus({ passed: PASSED, problems: docsReferenceProblems(process.cwd()) })
}
