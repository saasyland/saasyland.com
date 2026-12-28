import { describe, expect, it } from "vite-plus/test"

import { GIT_HOOKS } from "~/src/modules/_core/constants/git-hooks"

import { decoratedSubject, subjectOf, subjectProblems, undecoratedSubject } from "~/src/lib/git-hooks/commit-rules"

const ALLOWED_TYPES = `Allowed types: ${Object.keys(GIT_HOOKS.COMMIT_EMOJIS).join(", ")}`

describe(decoratedSubject, () => {
  it.each(Object.entries(GIT_HOOKS.COMMIT_EMOJIS))("puts the emoji of %s in front of a subject of that type", (type, emoji) => {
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

describe(undecoratedSubject, () => {
  it.each(Object.entries(GIT_HOOKS.COMMIT_EMOJIS))("takes the emoji of %s off a subject", (type, emoji) => {
    expect(undecoratedSubject(`${emoji} ${type}(scope): change`)).toBe(`${type}(scope): change`)
  })

  it("keeps a subject without an emoji", () => {
    expect(undecoratedSubject("feat(api)!: drop v0")).toBe("feat(api)!: drop v0")
  })
})

describe(subjectOf, () => {
  it("reads the first line that is neither blank nor a comment, without the spaces around it", () => {
    expect(subjectOf("\n# On branch main\n fix(auth): keep the locale \n\nThe body.\n")).toBe("fix(auth): keep the locale")
  })

  it("reads nothing from a message of comments only", () => {
    expect(subjectOf("# On branch main\n")).toBeUndefined()
  })
})

describe(subjectProblems, () => {
  it.each(["ci: shard the browser suite", "⚙️ ci: shard the browser suite", "Merge branch 'main'"])("accepts %j", (subject) => {
    expect(subjectProblems(subject)).toStrictEqual([])
  })

  it("leaves an empty subject to Git, which records none", () => {
    expect(subjectProblems("")).toStrictEqual([])
  })

  it.each(["Shard the browser suite", "wip: shard the browser suite"])(
    "shows the format and the types to a subject that starts with none of them: %j",
    (subject) => {
      expect(subjectProblems(subject)).toStrictEqual([
        `The commit title does not start with a type: "${subject}"\n   Expected: <type>(<scope>): <description> (#<issue>)\n   ${ALLOWED_TYPES}`,
      ])
    },
  )
})
