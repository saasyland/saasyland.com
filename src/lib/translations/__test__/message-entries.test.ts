import { describe, expect, it } from "vite-plus/test"

import { messageEntries } from "~/src/lib/translations/message-entries"

describe(messageEntries, () => {
  it("lists every message with its full key, in the order of the file", () => {
    expect(messageEntries({ actions: { cancel: "Cancel", confirm: { label: "Confirm" } }, title: "Settings" })).toStrictEqual([
      ["actions.cancel", "Cancel"],
      ["actions.confirm.label", "Confirm"],
      ["title", "Settings"],
    ])
  })

  it("lists nothing for a namespace without messages", () => {
    expect(messageEntries({})).toStrictEqual([])
  })
})
