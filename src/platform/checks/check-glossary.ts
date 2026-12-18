import { readFileSync, readdirSync } from "node:fs"
import { join, relative } from "node:path"
import process from "node:process"

import { FAILURE_EXIT_CODE, runProgram } from "~/src/platform/executables"
import {
  type CopyProblem,
  type CopySource,
  courseFileProblems,
  formatCopyProblem,
  mdxFileProblems,
  messageFileProblems,
  metaFileProblems,
} from "~/src/platform/translations/glossary-copy"
import { GLOSSARIES, type Glossary } from "~/src/platform/translations/glossary-terms"

import { codeUnitOrder } from "~/src/lib/sort-order"

const CONTENT_DIR = "content"
const COURSES_DIR = join(CONTENT_DIR, "courses")
const JSON_EXTENSION = ".json"

interface Directory {
  readonly directory: string
  readonly root: string
}

const filesIn = ({ directory, root }: Directory): string[] =>
  readdirSync(join(root, directory), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)))

type GlossarySource = readonly [files: readonly string[], problems: (copySource: CopySource) => CopyProblem[]]

const sources = ({ glossary: { locale }, root }: { glossary: Glossary; root: string }): readonly GlossarySource[] => {
  const contentFiles = filesIn({ directory: CONTENT_DIR, root })

  return [
    [filesIn({ directory: join("messages", locale), root }).filter((file) => file.endsWith(JSON_EXTENSION)), messageFileProblems],
    [contentFiles.filter((file) => file.endsWith(`.${locale}.mdx`)), mdxFileProblems],
    [contentFiles.filter((file) => file.endsWith(`.${locale}${JSON_EXTENSION}`)), metaFileProblems],
    [filesIn({ directory: COURSES_DIR, root }).filter((file) => file.endsWith(JSON_EXTENSION)), courseFileProblems],
  ]
}

const glossaryProblems = (root = process.cwd()): string[] =>
  GLOSSARIES.flatMap((glossary) =>
    sources({ glossary, root }).flatMap(([files, problemsOf]) =>
      files
        .toSorted(codeUnitOrder)
        .flatMap((file) =>
          problemsOf({ glossary, source: readFileSync(join(root, file), "utf8") }).map((problem) =>
            formatCopyProblem({ copyProblem: problem, file, glossary }),
          ),
        ),
    ),
  )

export const checkGlossary = (root = process.cwd()): void => {
  const problems = glossaryProblems(root)

  if (problems.length > 0) {
    console.error(problems.join("\n"))
    console.error(
      `\n${String(problems.length)} terms that a glossary in src/platform/translations/ never allows for their locale. Write the term the glossary prefers.`,
    )
    process.exitCode = FAILURE_EXIT_CODE
  } else {
    const languages = new Intl.ListFormat("en-US").format(GLOSSARIES.map(({ language }) => language))

    console.log(`✅ ${languages} copy uses no term that its glossary never allows.`)
  }
}

await runProgram({ main: checkGlossary, meta: import.meta })
