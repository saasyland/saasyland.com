import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"

import { HTTP } from "~/src/modules/_core/constants/http"
import { COURSE } from "~/src/modules/course/course.constants"
import { applyCourseImport, importSummary, planCourseImport, readCourseDocument } from "~/src/modules/course/course.import"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

export const importCourses = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([
    withRateLimit({ ...COURSE.IMPORT_RATE_LIMIT, mutationKey: COURSE.MUTATION_KEYS.IMPORT }),
    authorized({ course: ["create", "update", "delete"] }),
  ])
  .validator((input: Course["importCourses"]) => courseZodSchemas.importCourses.parse(input))
  .handler(async ({ data: { document, dryRun, removeMissing } }) => {
    const read = readCourseDocument(document)
    if (read.outcome === COURSE.IMPORT.INVALID) {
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
  mutationKey: COURSE.MUTATION_KEYS.IMPORT,
})
