import { env } from "cloudflare:workers"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { SECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { COURSE_MUTATION_KEYS } from "~/src/modules/course/course.constants"
import { COURSE_COVER_UPLOADS_PER_MINUTE, coverObjectKey, coverVariantKey } from "~/src/modules/course/course.cover"
import { removeCoverObjects } from "~/src/modules/course/course.objects"
import { course } from "~/src/modules/course/course.schema"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"

import { attemptAsync } from "~/src/lib/result"

const UPLOAD_RATE_LIMIT = { max: COURSE_COVER_UPLOADS_PER_MINUTE, window: SECONDS_PER_MINUTE } as const

export const uploadCourseCover = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...UPLOAD_RATE_LIMIT, kind: "upload-course-cover" }), authorized({ course: ["update"] })])
  .validator((input: Course["uploadCourseCover"]) => courseZodSchemas.uploadCourseCover.parse(input))
  .handler(async ({ data: { contentType, courseId, extension, variants } }) => {
    const row = foundRow(await db.select({ cover: course.cover }).from(course).where(eq(course.id, courseId)).limit(1))

    const cover = coverObjectKey({ courseId, coverId: v7(), extension })

    const stored = await attemptAsync(() =>
      Promise.all(
        variants.map(({ image, width }) => env.MEDIA.put(coverVariantKey({ cover, width }), image, { httpMetadata: { contentType } })),
      ),
    )

    if (stored.ok) {
      const [updated] = await db.update(course).set({ cover }).where(eq(course.id, courseId)).returning({ cover: course.cover })
      if (updated) {
        await removeCoverObjects(row.cover)

        return updated
      }

      await removeCoverObjects(cover)
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    await removeCoverObjects(cover)
    throw stored.error
  })

export const uploadCourseCoverMutation = mutationOptions({
  mutationFn: (data: Course["uploadCourseCover"]) => uploadCourseCover({ data }),
  mutationKey: COURSE_MUTATION_KEYS.UPLOAD_COVER,
})
