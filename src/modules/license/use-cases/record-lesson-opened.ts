import "@tanstack/react-start/server-only"

import { and, isNull } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { opensPurchase } from "~/src/modules/lesson/lesson.access"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { license } from "~/src/modules/license/license.schema"
import { courseLicenseOf } from "~/src/modules/license/use-cases/holds-course-license"

export const recordLessonOpened = async ({
  lesson,
  viewer,
}: {
  readonly lesson: Pick<Lesson["select"], "access" | "id">
  readonly viewer: Lesson["viewer"] | undefined
}): Promise<void> => {
  if (viewer && opensPurchase({ access: lesson.access, viewer })) {
    await db
      .update(license)
      .set({ lessonOpenedAt: new Date(), openedLessonId: lesson.id })
      .where(and(courseLicenseOf(viewer.userId), isNull(license.lessonOpenedAt)))
  }
}
