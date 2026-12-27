import type * as zod from "zod"

import { COURSE_DOCUMENT_INVALID, COURSE_IMPORT, COURSE_IMPORT_PROBLEMS_MAX } from "~/src/modules/course/course.constants"
import { courseZodSchemas } from "~/src/modules/course/course.zod"

import { attempt } from "~/src/lib/errors/result"

const pathOf = (path: readonly PropertyKey[]): string => path.map(String).join(".")

const problemsOf = (issue: zod.core.$ZodIssue) => {
  if (issue.code === "unrecognized_keys") {
    return issue.keys.map((key) => ({ message: "keyUnknown", path: pathOf([...issue.path, key]) }))
  }

  return [{ message: issue.message, path: pathOf(issue.path) }]
}

const checkCourseDocument = (json: unknown) => {
  const result = courseZodSchemas.courseDocument.safeParse(json)
  if (result.success) {
    return { document: result.data, outcome: COURSE_IMPORT.VALID } as const
  }

  const problems = result.error.issues.flatMap((issue) => problemsOf(issue))

  return { outcome: COURSE_IMPORT.INVALID, problemCount: problems.length, problems: problems.slice(0, COURSE_IMPORT_PROBLEMS_MAX) } as const
}

export const readCourseDocument = (text: string) => {
  const json = attempt((): unknown => JSON.parse(text))

  if (json.ok) {
    return checkCourseDocument(json.value)
  }

  return { outcome: COURSE_IMPORT.INVALID, problemCount: 1, problems: [COURSE_DOCUMENT_INVALID] } as const
}
