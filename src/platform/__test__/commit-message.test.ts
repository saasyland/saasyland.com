import { describe, expect, it } from "vite-plus/test"

import { COMMIT_EMOJIS, decoratedSubject, subjectOf, subjectProblems, undecoratedSubject } from "~/src/platform/commit-message"

const ALLOWED_TYPES = `Allowed types: ${Object.keys(COMMIT_EMOJIS).join(", ")}`

describe("decoratedSubject", () => {
  it.each(Object.entries(COMMIT_EMOJIS))("puts the emoji of %s in front of a subject of that type", (type, emoji) => {
    expect(decoratedSubject(`${type}(scope): change`)).toBe(`${emoji} ${type}(scope): change`)
  })

  it.each(["✨ feat(courses): add courses", "Merge branch 'main'", 'Revert "feat: x"', "fixup! feat: x", "squash! feat: x"])(
    "keeps %j, which already has its emoji or comes from Git",
    (subject) => {
      expect(decoratedSubject(subject)).toBe(subject)
    },
  )

  it("keeps a breaking change's subject apart from its emoji", () => {
    expect(decoratedSubject("feat(api)!: drop v0")).toBe("✨ feat(api)!: drop v0")
  })
})

describe("undecoratedSubject", () => {
  it.each(Object.entries(COMMIT_EMOJIS))("takes the emoji of %s off a subject", (type, emoji) => {
    expect(undecoratedSubject(`${emoji} ${type}(scope): change`)).toBe(`${type}(scope): change`)
  })

  it("keeps a subject without an emoji", () => {
    expect(undecoratedSubject("feat(api)!: drop v0")).toBe("feat(api)!: drop v0")
  })
})

describe("subjectOf", () => {
  it("reads the first line that is neither blank nor a comment, without the spaces around it", () => {
    expect(subjectOf("\n# On branch main\n fix(auth): keep the locale \n\nThe body.\n")).toBe("fix(auth): keep the locale")
  })

  it("reads nothing from a message of comments only", () => {
    expect(subjectOf("# On branch main\n")).toBe("")
  })
})

describe("subjectProblems", () => {
  it.each(["ci: shard the browser suite", "⚙️ ci: shard the browser suite", "Merge branch 'main'"])("accepts %j", (subject) => {
    expect(subjectProblems(subject)).toStrictEqual([])
  })

  it("explains the conventional format to a subject without a type", () => {
    expect(subjectProblems("Shard the browser suite")).toStrictEqual([
      "Commit message does not follow conventional format.",
      "Expected: <type>(<scope>): <description> (#<issue>)",
      ALLOWED_TYPES,
    ])
  })

  it("names a type the hook has no emoji for", () => {
    expect(subjectProblems("wip: shard the browser suite")).toStrictEqual(['Unknown commit type: "wip"', ALLOWED_TYPES])
  })
})
