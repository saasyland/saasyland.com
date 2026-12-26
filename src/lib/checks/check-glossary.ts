import { readFileSync, readdirSync } from "node:fs"
import { join, relative } from "node:path"
import process from "node:process"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { FAILURE_EXIT_CODE, runProgram } from "~/src/lib/programs/executables"
import {
  type CopyProblem,
  type CopySource,
  courseFileProblems,
  formatCopyProblem,
  mdxFileProblems,
  messageFileProblems,
  metaFileProblems,
} from "~/src/lib/translations/glossary-copy"
import { GLOSSARIES, type Glossary } from "~/src/lib/translations/glossary-terms"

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

const PASSED = `✅ ${GLOSSARIES.map(({ language }) => language).join(" and ")} copy uses no term that its glossary never allows.`

export const checkGlossary = (root = process.cwd()): void => {
  const problems = glossaryProblems(root)

  if (problems.length === 0) {
    console.log(PASSED)

    return
  }

  console.error(problems.join("\n"))
  console.error(
    `\n${problems.length} terms that a glossary in src/lib/translations/ never allows for their locale. Write the term the glossary prefers.`,
  )
  process.exitCode = FAILURE_EXIT_CODE
}

runProgram({ main: checkGlossary, meta: import.meta })
