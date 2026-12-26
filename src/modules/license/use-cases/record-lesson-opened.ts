import "@tanstack/react-start/server-only"

import { and, isNull } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { type Viewer, opensPurchase } from "~/src/modules/lesson/lesson.access"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { license } from "~/src/modules/license/license.schema"
import { courseLicenseOf } from "~/src/modules/license/use-cases/holds-course-license"

interface LessonOpened {
  readonly lesson: Pick<Lesson["select"], "access" | "id">
  readonly viewer: Viewer | undefined
}

export const recordLessonOpened = async ({ lesson, viewer }: LessonOpened): Promise<void> => {
  if (viewer && opensPurchase({ access: lesson.access, viewer })) {
    await db
      .update(license)
      .set({ lessonOpenedAt: new Date(), openedLessonId: lesson.id })
      .where(and(courseLicenseOf(viewer.userId), isNull(license.lessonOpenedAt)))
  }
}
