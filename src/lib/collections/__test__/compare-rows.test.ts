import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { compareRows } from "~/src/lib/collections/compare-rows"

const FIRST = { id: "first", position: 1, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "First", [I18N.SUPPORTED_LOCALE.PL_PL]: "Pierwszy" } }
const SECOND = { id: "second", position: 2, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Second" } }
const THIRD = { id: "third", position: 3, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Third" } }

const SAME = { fields: { title: { [I18N.SUPPORTED_LOCALE.EN_US]: "First", [I18N.SUPPORTED_LOCALE.PL_PL]: "Pierwszy" } }, id: "first" }
const EDITED = { fields: { title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Second, revised" } }, id: "second" }
const ADDED = { fields: { title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Fourth" } }, id: "fourth" }

describe(compareRows, () => {
  it("answers what to create, update and leave alone, and keeps the rows nobody asked for", () => {
    const changes = compareRows({ removeMissing: false, rows: [FIRST, SECOND, THIRD], wanted: [ADDED, SAME, EDITED] })

    expect(changes).toStrictEqual({
      create: [ADDED],
      keep: [THIRD],
      matched: [FIRST, SECOND],
      remove: [],
      unchanged: [SAME],
      update: [EDITED],
    })
  })

  it("removes the rows nobody asked for only when told to", () => {
    const changes = compareRows({ removeMissing: true, rows: [FIRST, THIRD], wanted: [SAME] })

    expect(changes).toStrictEqual({ create: [], keep: [], matched: [FIRST], remove: [THIRD], unchanged: [SAME], update: [] })
  })

  it("compares only the fields it is given", () => {
    const changes = compareRows({ removeMissing: false, rows: [SECOND], wanted: [{ fields: { position: 2 }, id: "second" }] })

    expect(changes.unchanged).toHaveLength(1)
  })
})
