import { describe, expect, it } from "vite-plus/test"

import { squashTitle } from "~/scripts/enqueue-pr"

describe("squashTitle", () => {
  it("gives a pull request title the emoji the commit hook would, which the merge queue's squash commit then carries", () => {
    expect(squashTitle("ci: test pull requests together in the merge queue ")).toBe("⚙️ ci: test pull requests together in the merge queue")
  })

  it("keeps a title that already has its emoji", () => {
    expect(squashTitle("⚙️ ci: test pull requests together in the merge queue")).toBe(
      "⚙️ ci: test pull requests together in the merge queue",
    )
  })
})
