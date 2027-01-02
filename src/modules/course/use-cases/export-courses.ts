import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"

import { HTTP } from "~/src/modules/_core/constants/http"
import { COURSE } from "~/src/modules/course/course.constants"
import { exportCourseDocument } from "~/src/modules/course/course.export"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"

export const exportCourses = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ course: ["read"] })])
  .validator((input: Course["exportCourses"]) => courseZodSchemas.exportCourses.parse(input))
  .handler(({ data }) => exportCourseDocument(data))

export const exportCoursesMutation = mutationOptions({
  mutationFn: (data: Course["exportCourses"]) => exportCourses({ data }),
  mutationKey: COURSE.MUTATION_KEYS.EXPORT,
})
