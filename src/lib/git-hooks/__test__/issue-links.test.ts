import { describe, expect, it } from "vite-plus/test"

import { GITHUB_MAIN_BRANCH, GITHUB_REPOSITORY } from "~/src/integrations/github/github.constants"

import { COMMIT_EMOJIS } from "~/src/lib/git-hooks/commit-rules"
import { branchCommand, footerReferences, namedBranch, referenceText, titleReference } from "~/src/lib/git-hooks/issue-links"

const ISSUE = 1043
const OTHER_ISSUE = 129
const OTHER_REPOSITORY = "cli"
const TITLE = "🐛 fix(auth): keep the locale"
const HERE = { issue: ISSUE, repository: GITHUB_REPOSITORY.NAME }
const ELSEWHERE = { issue: OTHER_ISSUE, repository: OTHER_REPOSITORY }
const ELSEWHERE_TEXT = `${GITHUB_REPOSITORY.OWNER}/${OTHER_REPOSITORY}#${OTHER_ISSUE}`

describe("titleReference", () => {
  it("reads the issue at the end of a title, of this repository or of another one of its owner", () => {
    expect(titleReference(`${TITLE} (#${ISSUE})`)).toStrictEqual(HERE)
    expect(titleReference(`${TITLE} (${ELSEWHERE_TEXT})`)).toStrictEqual(ELSEWHERE)
  })

  it.each([
    TITLE,
    `${TITLE} #1043`,
    `${TITLE}(#1043)`,
    `${TITLE} (#0)`,
    `${TITLE} (#1043) again`,
    `${TITLE} (someone/cli#129)`,
    `${TITLE} (#<issue>)`,
  ])("reads no issue from %j", (title) => {
    expect(titleReference(title)).toBeUndefined()
  })
})

describe("footerReferences", () => {
  it("reads each Refs footer line, for an issue of this repository or of another one of its owner", () => {
    expect(footerReferences(`${TITLE}\n\nThe link carries the locale.\n\nRefs #${ISSUE}\nRefs ${ELSEWHERE_TEXT}  \n`)).toStrictEqual([
      HERE,
      ELSEWHERE,
    ])
  })

  it("reads the footer below the comments and blank lines that Git strips, and with the line ends of Windows", () => {
    expect(footerReferences(`\n# A comment\n${TITLE}\n# Another comment\n\n\nRefs #${ISSUE}`)).toStrictEqual([HERE])
    expect(footerReferences(`${TITLE}\r\n\r\nRefs #${ISSUE}\r\n`)).toStrictEqual([HERE])
  })

  it("reads no reference from the paragraph of the title", () => {
    expect(footerReferences(`${TITLE}\nRefs #${ISSUE}`)).toStrictEqual([])
  })

  it.each([
    "Refs: #1043",
    "refs #1043",
    "Refs #0",
    "Refs 1043",
    " Refs #1043",
    "Refs #1043, #1044",
    "Refs someone/cli#129",
    "See Refs #1043",
  ])("reads no reference from %j, which is not a footer line of the form Refs #<issue>", (line) => {
    expect(footerReferences(`${TITLE}\n\n${line}\n`)).toStrictEqual([])
  })
})

describe("referenceText", () => {
  it("writes an issue of this repository as #<issue>, one of another repository with its full name, and an unknown one as a placeholder", () => {
    expect(referenceText(HERE)).toBe(`#${ISSUE}`)
    expect(referenceText(ELSEWHERE)).toBe(ELSEWHERE_TEXT)
    expect(referenceText()).toBe("#<issue>")
  })
})

describe("namedBranch", () => {
  it.each(Object.keys(COMMIT_EMOJIS))("reads the issue of a branch of the type %s", (type) => {
    expect(namedBranch(`${type}/${ISSUE}-sonarqube-link-2`)).toStrictEqual({ issue: ISSUE, type })
  })

  it.each([
    GITHUB_MAIN_BRANCH,
    "",
    "fix/sonarqube-link",
    "fix/1043",
    "fix/1043-",
    "fix/0-sonarqube-link",
    "wip/1043-sonarqube-link",
    "fix/1043-SonarQube",
    "fix/1043-sonarqube_link",
    "fix/1043-sonarqube--link",
    "fix/1043-sonarqube/link",
    "1043-sonarqube-link",
  ])("reads nothing from %j, which is not <type>/<issue>-<short-name>", (branch) => {
    expect(namedBranch(branch)).toBeUndefined()
  })
})

describe("branchCommand", () => {
  it.each([
    ["fix/editor-link", "git branch -m fix/editor-link fix/1043-editor-link"],
    ["docs/1042-editor-link", "git branch -m docs/1042-editor-link docs/1043-editor-link"],
    ["wip/Editor_Link!", "git branch -m wip/Editor_Link! fix/1043-editor-link"],
    ["editor-link", "git branch -m editor-link fix/1043-editor-link"],
    ["feat/1043", "git branch -m feat/1043 feat/1043-<short-name>"],
  ])("renames %s to its type, the issue and its words, with the type of the title when it has none", (branch, command) => {
    expect(branchCommand({ branch, reference: HERE, title: TITLE })).toBe(command)
  })

  it("starts a new branch from main, which nobody renames", () => {
    expect(branchCommand({ branch: GITHUB_MAIN_BRANCH, reference: HERE, title: TITLE })).toBe("git switch -c fix/1043-<short-name>")
  })

  it("leaves a placeholder for a type and an issue that neither the branch nor the title names", () => {
    expect(branchCommand({ branch: "editor-link", reference: undefined, title: "keep the locale" })).toBe(
      "git branch -m editor-link <type>/<issue>-editor-link",
    )
  })
})
