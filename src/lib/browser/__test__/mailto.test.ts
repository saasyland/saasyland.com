import { describe, expect, it } from "vite-plus/test"

import { mailtoUrl } from "~/src/lib/browser/mailto"

describe("mailtoUrl", () => {
  it("addresses an email with its subject encoded for the link", () => {
    expect(mailtoUrl({ address: "hello@example.test", subject: "Architecture call, Agency licence" })).toBe(
      "mailto:hello@example.test?subject=Architecture%20call%2C%20Agency%20licence",
    )
  })
})
