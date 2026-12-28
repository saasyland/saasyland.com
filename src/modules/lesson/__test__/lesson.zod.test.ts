import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"

const VALID_LESSON = {
  access: LESSON.ACCESS.PAID,
  description: { [I18N.SUPPORTED_LOCALE.EN_US]: "Read `README.md` first." },
  lessonId: "0195a2b4-6c8d-7e9f-8a0b-00000000c001",
  slug: "tour",
  status: LESSON.STATUS.PUBLISHED,
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "A tour." },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Tour" },
}

const moment = ({ at, label = "Moment" }: { readonly at: string; readonly label?: string }) => ({
  at,
  label: { [I18N.SUPPORTED_LOCALE.EN_US]: label },
})

describe("updateLesson", () => {
  it("reads key moment times as seconds and sorts the moments by time", () => {
    const parsed = lessonZodSchemas.updateLesson.parse({
      ...VALID_LESSON,
      keyMoments: [moment({ at: "1:02:03", label: "Late" }), moment({ at: "0:05", label: "Early" })],
    })

    expect(parsed.keyMoments).toStrictEqual([
      { label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Early" }, seconds: 5 },
      { label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Late" }, seconds: 3723 },
    ])
  })

  it.each(["", "2", "2:75", "25:00:00"])("refuses the time %j", (at) => {
    expect(lessonZodSchemas.updateLesson.safeParse({ ...VALID_LESSON, keyMoments: [moment({ at })] }).error?.issues).toMatchObject([
      { message: "timeInvalid" },
    ])
  })

  it("requires an English label and limits the number of moments and the description", () => {
    expect(
      lessonZodSchemas.updateLesson.safeParse({
        ...VALID_LESSON,
        keyMoments: [{ at: "0:10", label: { [I18N.SUPPORTED_LOCALE.PL_PL]: "Start" } }],
      }).error?.issues,
    ).toMatchObject([{ message: "defaultLocaleRequired" }])
    expect(
      lessonZodSchemas.updateLesson.safeParse({
        ...VALID_LESSON,
        keyMoments: Array.from({ length: LESSON.KEY_MOMENTS_MAX_ITEMS + 1 }, () => moment({ at: "0:10" })),
      }).error?.issues,
    ).toMatchObject([{ message: "tooManyKeyMoments" }])
    expect(
      lessonZodSchemas.updateLesson.safeParse({
        ...VALID_LESSON,
        description: { [I18N.SUPPORTED_LOCALE.EN_US]: "x".repeat(LESSON.DESCRIPTION_MAX_LENGTH + 1) },
        keyMoments: [],
      }).error?.issues,
    ).toMatchObject([{ message: "descriptionTooLong" }])
  })
})
