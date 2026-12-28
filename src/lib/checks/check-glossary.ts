import { readFileSync, readdirSync } from "node:fs"
import { join, relative } from "node:path"
import process from "node:process"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Translations } from "~/src/modules/_core/types/translations"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { runProgram } from "~/src/lib/programs/executables"
import {
  courseFileProblems,
  formatCopyProblem,
  mdxFileProblems,
  messageFileProblems,
  metaFileProblems,
} from "~/src/lib/translations/glossary-copy"
import { glossaries } from "~/src/lib/translations/glossary-terms"

const CONTENT_DIR = "content"
const COURSES_DIR = join(CONTENT_DIR, "courses")
const JSON_EXTENSION = ".json"

const filesIn = ({ directory, root }: { readonly directory: string; readonly root: string }): string[] =>
  readdirSync(join(root, directory), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)))

const sources = ({
  glossary: { locale },
  root,
}: {
  glossary: Translations["glossary"]
  root: string
}): readonly (readonly [
  files: readonly string[],
  problems: (copySource: Translations["copySource"]) => Translations["copyProblem"][],
])[] => {
  const contentFiles = filesIn({ directory: CONTENT_DIR, root })

  return [
    [filesIn({ directory: join("messages", locale), root }).filter((file) => file.endsWith(JSON_EXTENSION)), messageFileProblems],
    [contentFiles.filter((file) => file.endsWith(`.${locale}.mdx`)), mdxFileProblems],
    [contentFiles.filter((file) => file.endsWith(`.${locale}${JSON_EXTENSION}`)), metaFileProblems],
    [filesIn({ directory: COURSES_DIR, root }).filter((file) => file.endsWith(JSON_EXTENSION)), courseFileProblems],
  ]
}

const glossaryProblems = (root = process.cwd()): string[] =>
  glossaries.flatMap((glossary) =>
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

const PASSED = `✅ ${glossaries.map(({ language }) => language).join(" and ")} copy uses no term that its glossary never allows.`

export const checkGlossary = (root = process.cwd()): void => {
  const problems = glossaryProblems(root)

  if (problems.length === 0) {
    console.log(PASSED)

    return
  }

  console.error(problems.join("\n"))
  console.error(`\n${problems.length} terms that the glossary of their locale never allows. Write the term the glossary prefers.`)
  process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
}

runProgram({ main: checkGlossary, meta: import.meta })
