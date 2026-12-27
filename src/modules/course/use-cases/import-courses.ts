import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"

import { COURSE_IMPORT, COURSE_IMPORT_RATE_LIMIT, COURSE_MUTATION_KEYS } from "~/src/modules/course/course.constants"
import { readCourseDocument } from "~/src/modules/course/course.document"
import { applyCourseImport, importSummary, planCourseImport } from "~/src/modules/course/course.import"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"

export const importCourses = createServerFn({ method: "POST" })
  .middleware([
    withRateLimit({ ...COURSE_IMPORT_RATE_LIMIT, kind: "import-courses" }),
    authorized({ course: ["create", "update", "delete"] }),
  ])
  .validator((input: Course["importCourses"]) => courseZodSchemas.importCourses.parse(input))
  .handler(async ({ data: { document, dryRun, removeMissing } }) => {
    const read = readCourseDocument(document)
    if (read.outcome === COURSE_IMPORT.INVALID) {
      return read
    }

    const plan = await planCourseImport({ document: read.document, removeMissing })
    if (dryRun) {
      return importSummary(plan)
    }

    await applyCourseImport(plan)

    return importSummary(plan)
  })

export const importCoursesMutation = mutationOptions({
  mutationFn: (data: Course["importCourses"]) => importCourses({ data }),
  mutationKey: COURSE_MUTATION_KEYS.IMPORT,
})
