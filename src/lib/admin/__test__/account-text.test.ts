import { describe, expect, it } from "vite-plus/test"

import { accountText } from "~/src/lib/admin/account-text"

describe("accountText", () => {
  it("writes an account as its name followed by its email in angle brackets", () => {
    expect(accountText({ email: "ada@example.test", name: "Ada Lovelace" })).toBe("Ada Lovelace <ada@example.test>")
  })
})
