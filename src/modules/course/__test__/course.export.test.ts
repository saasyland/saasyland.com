import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { IDS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { exportCourseDocument } from "~/src/modules/course/course.export"
import { lesson } from "~/src/modules/lesson/lesson.schema"

beforeEach(async () => {
  await seedCatalogue()
})

describe(exportCourseDocument, () => {
  it("writes a chapter that has no lessons yet", async () => {
    await db.delete(lesson).where(eq(lesson.chapterId, IDS.CHAPTER_TWO))

    const document = await exportCourseDocument({ courseId: IDS.COURSE })

    expect(
      document.courses.map(({ chapters }) => chapters.map(({ lessons, title }) => ({ lessons: lessons.length, title }))),
    ).toStrictEqual([
      [
        { lessons: 2, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "First", [I18N.SUPPORTED_LOCALE.PL_PL]: "Pierwszy" } },
        { lessons: 0, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Second" } },
      ],
    ])
  })
})
