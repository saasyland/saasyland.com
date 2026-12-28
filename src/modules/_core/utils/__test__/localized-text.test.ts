import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import { localize, localizeList } from "~/src/modules/_core/utils/localized-text"
import { localizedTextZodSchemas } from "~/src/modules/_core/zod/localized-text"

describe("localized text", () => {
  it("uses the translation and falls back to English when it is missing or empty", () => {
    const text = { [I18N.SUPPORTED_LOCALE.DE_DE]: "", [I18N.SUPPORTED_LOCALE.EN_US]: "Lesson", [I18N.SUPPORTED_LOCALE.PL_PL]: "Lekcja" }

    expect(localize({ locale: I18N.SUPPORTED_LOCALE.PL_PL, text })).toBe("Lekcja")
    expect(localize({ locale: I18N.SUPPORTED_LOCALE.DE_DE, text })).toBe("Lesson")
    expect(localize({ locale: I18N.SUPPORTED_LOCALE.JA_JP, text })).toBe("Lesson")
    expect(localize({ locale: I18N.SUPPORTED_LOCALE.JA_JP, text: {} })).toBe("")
  })

  it("requires English and accepts only supported locales", () => {
    expect(
      localizedTextZodSchemas.localizedText.safeParse({
        [I18N.SUPPORTED_LOCALE.EN_US]: " Lesson ",
        [I18N.SUPPORTED_LOCALE.PL_PL]: "Lekcja",
      }).data,
    ).toStrictEqual({
      [I18N.SUPPORTED_LOCALE.EN_US]: "Lesson",
      [I18N.SUPPORTED_LOCALE.PL_PL]: "Lekcja",
    })
    expect(localizedTextZodSchemas.localizedText.safeParse({ [I18N.SUPPORTED_LOCALE.PL_PL]: "Lekcja" }).error?.issues).toMatchObject([
      {
        message: "defaultLocaleRequired",
        path: [I18N.SUPPORTED_LOCALE.EN_US],
      },
    ])
    expect(
      localizedTextZodSchemas.localizedText.safeParse({ [I18N.SUPPORTED_LOCALE.EN_US]: "x".repeat(LOCALIZED_TEXT.MAX_LENGTH + 1) }).error
        ?.issues,
    ).toMatchObject([{ message: "textTooLong" }])
    expect(localizedTextZodSchemas.localizedText.safeParse({ [I18N.SUPPORTED_LOCALE.EN_US]: "  " }).success).toBe(false)
    expect(localizedTextZodSchemas.localizedText.safeParse({ "en-GB": "Lesson", [I18N.SUPPORTED_LOCALE.EN_US]: "Lesson" }).success).toBe(
      false,
    )
  })
})

describe("optional localized text", () => {
  it("accepts an empty text and limits each translation", () => {
    expect(localizedTextZodSchemas.optionalLocalizedText.parse({})).toStrictEqual({})
    expect(localizedTextZodSchemas.optionalLocalizedText.parse({ [I18N.SUPPORTED_LOCALE.PL_PL]: " Wstęp " })).toStrictEqual({
      [I18N.SUPPORTED_LOCALE.PL_PL]: "Wstęp",
    })
    expect(
      localizedTextZodSchemas.optionalLocalizedText.safeParse({ [I18N.SUPPORTED_LOCALE.EN_US]: "x".repeat(LOCALIZED_TEXT.MAX_LENGTH + 1) })
        .error?.issues,
    ).toMatchObject([{ message: "textTooLong" }])
  })
})

describe("localized lists", () => {
  it("uses the visitor's list and falls back to the English one when it is missing or empty", () => {
    const list = { [I18N.SUPPORTED_LOCALE.DE_DE]: [], [I18N.SUPPORTED_LOCALE.EN_US]: ["Ship it"], [I18N.SUPPORTED_LOCALE.PL_PL]: ["Wdróż"] }

    expect(localizeList({ list, locale: I18N.SUPPORTED_LOCALE.PL_PL })).toStrictEqual(["Wdróż"])
    expect(localizeList({ list, locale: I18N.SUPPORTED_LOCALE.DE_DE })).toStrictEqual(["Ship it"])
    expect(localizeList({ list, locale: I18N.SUPPORTED_LOCALE.JA_JP })).toStrictEqual(["Ship it"])
    expect(localizeList({ list: {}, locale: I18N.SUPPORTED_LOCALE.JA_JP })).toStrictEqual([])
  })

  it("trims each item and refuses empty, long or too many items", () => {
    expect(localizedTextZodSchemas.localizedList.parse({ [I18N.SUPPORTED_LOCALE.EN_US]: [" Ship it "] })).toStrictEqual({
      [I18N.SUPPORTED_LOCALE.EN_US]: ["Ship it"],
    })
    expect(localizedTextZodSchemas.localizedList.safeParse({ [I18N.SUPPORTED_LOCALE.EN_US]: [" "] }).error?.issues).toMatchObject([
      { message: "itemRequired" },
    ])
    expect(
      localizedTextZodSchemas.localizedList.safeParse({
        [I18N.SUPPORTED_LOCALE.EN_US]: ["x".repeat(LOCALIZED_TEXT.LIST_ITEM_MAX_LENGTH + 1)],
      }).error?.issues,
    ).toMatchObject([{ message: "itemTooLong" }])
    expect(
      localizedTextZodSchemas.localizedList.safeParse({
        [I18N.SUPPORTED_LOCALE.EN_US]: Array.from({ length: LOCALIZED_TEXT.LIST_MAX_ITEMS + 1 }, () => "Item"),
      }).error?.issues,
    ).toMatchObject([{ message: "tooManyItems" }])
  })
})
