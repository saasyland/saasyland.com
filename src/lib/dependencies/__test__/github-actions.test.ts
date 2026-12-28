import { readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { describe, expect, it, vi } from "vite-plus/test"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"

import {
  actionReferences,
  latestRelease,
  outdatedActions,
  pinActions,
  referencesIn,
  releaseFromTags,
  updateActions,
} from "~/src/lib/dependencies/github-actions"
import { runCommand, systemExecutable } from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { present } from "~/src/lib/testing/lib/present"

const CHECKOUT = "actions/checkout"
const SETUP_BUN = "oven-sh/setup-bun"
const OLD_COMMIT = "1".repeat(40)
const TAG_OBJECT = "2".repeat(40)
const NEW_COMMIT = "3".repeat(40)
const MAJOR_COMMIT = "4".repeat(40)
const OLDER_COMMIT = "5".repeat(40)
const WORKFLOW = ".github/workflows/ci.yml"
const SETUP_ACTION = ".github/actions/setup/action.yml"

const CHECKOUT_RELEASE: Dependencies["actionRelease"] = { commit: NEW_COMMIT, version: "v7.0.1" }
const SETUP_BUN_RELEASE: Dependencies["actionRelease"] = { commit: OLD_COMMIT, version: "v2.2.0" }
const RELEASES = new Map([
  [CHECKOUT, CHECKOUT_RELEASE],
  [SETUP_BUN, SETUP_BUN_RELEASE],
])

const workflow = (checkout: string): string =>
  [
    "jobs:",
    "  check:",
    "    steps:",
    `      - uses: ${checkout}`,
    "        with:",
    "          persist-credentials: false",
    "      - uses: ./.github/actions/setup",
    "      - name: Upload",
    `        uses: ${CHECKOUT}/subpath@v7`,
    "",
  ].join("\n")

const SETUP = `runs:\n  steps:\n    - uses: ${SETUP_BUN}@${OLD_COMMIT} # v2.2.0\n`

const repository = (checkout: string): string =>
  createContentDirectory({ "README.md": `uses: ${CHECKOUT}@v1\n`, [SETUP_ACTION]: SETUP, [WORKFLOW]: workflow(checkout) })

const latestOf = vi.fn<Dependencies["latestRelease"]>((name) => {
  const release = present(RELEASES.get(name))

  return release
})

describe(referencesIn, () => {
  it("reads each other repository's action with its ref and tag, and skips local actions", () => {
    expect(referencesIn({ file: WORKFLOW, source: workflow(`${CHECKOUT}@${OLD_COMMIT} # v7.0.0`) })).toStrictEqual([
      { action: CHECKOUT, file: WORKFLOW, ref: OLD_COMMIT, repository: CHECKOUT, tag: "v7.0.0" },
      { action: `${CHECKOUT}/subpath`, file: WORKFLOW, ref: "v7", repository: CHECKOUT },
    ])
  })
})

describe(actionReferences, () => {
  it("reads the workflows and the composite actions, and nothing else", () => {
    expect(actionReferences(repository(`${CHECKOUT}@v7`)).map(({ file }) => file)).toStrictEqual([SETUP_ACTION, WORKFLOW, WORKFLOW])
  })
})

describe(releaseFromTags, () => {
  const tags = [
    `${OLDER_COMMIT}\trefs/tags/v6.9.0`,
    `${TAG_OBJECT}\trefs/tags/v7.0.1`,
    `${NEW_COMMIT}\trefs/tags/v7.0.1^{}`,
    `${OLD_COMMIT}\trefs/tags/v7.0.0`,
    `${MAJOR_COMMIT}\trefs/tags/v7`,
    `${MAJOR_COMMIT}\trefs/tags/v8.0.0-beta.1`,
    "",
  ].join("\n")

  it("takes the newest stable release and the commit an annotated tag points to", () => {
    expect(releaseFromTags({ output: tags, repository: CHECKOUT })).toStrictEqual(CHECKOUT_RELEASE)
  })

  it("fails for a repository without a release tag", () => {
    expect(() => releaseFromTags({ output: `${MAJOR_COMMIT}\trefs/tags/v7\n`, repository: CHECKOUT })).toThrow(
      `${CHECKOUT} has no release tag`,
    )
  })
})

const GIT_ISOLATION = { GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" } as const

const git = ({ args, cwd }: { readonly args: readonly string[]; readonly cwd: string }): void => {
  const { status } = runCommand({
    args: ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...args],
    capture: true,
    command: systemExecutable({ name: PROGRAMS.SYSTEM.GIT }),
    cwd,
    env: { ...process.env, ...GIT_ISOLATION },
  })

  expect(status).toBe(0)
}

describe(latestRelease, () => {
  it("asks git for the tags of the action's GitHub repository and takes its newest release", () => {
    const root = createContentDirectory({ "owner/action.git/README.md": "action\n" })
    const action = join(root, "owner/action.git")
    git({ args: ["init", "--quiet"], cwd: action })
    git({ args: ["add", "README.md"], cwd: action })
    git({ args: ["commit", "--quiet", "-m", "first"], cwd: action })
    git({ args: ["tag", "v1.0.0"], cwd: action })
    git({ args: ["commit", "--quiet", "--allow-empty", "-m", "second"], cwd: action })
    git({ args: ["tag", "-a", "v1.1.0", "-m", "v1.1.0"], cwd: action })
    vi.stubEnv("GIT_CONFIG_GLOBAL", GIT_ISOLATION.GIT_CONFIG_GLOBAL)
    vi.stubEnv("GIT_CONFIG_NOSYSTEM", GIT_ISOLATION.GIT_CONFIG_NOSYSTEM)
    vi.stubEnv("GIT_CONFIG_COUNT", "1")
    vi.stubEnv("GIT_CONFIG_KEY_0", `url.${root}/.insteadOf`)
    vi.stubEnv("GIT_CONFIG_VALUE_0", "https://github.com/")
    const head = runCommand({
      args: ["rev-parse", "HEAD"],
      capture: true,
      command: systemExecutable({ name: PROGRAMS.SYSTEM.GIT }),
      cwd: action,
    })

    expect(latestRelease("owner/action")).toStrictEqual({ commit: head.stdout.trim(), version: "v1.1.0" })
    expect(() => latestRelease("owner/missing")).toThrow("git ls-remote --tags failed for owner/missing")
  })
})

describe(pinActions, () => {
  it("rewrites the commit and the tag of every action it has a release for", () => {
    expect(pinActions({ releases: RELEASES, source: `  - uses: ${CHECKOUT}@v7\n  - uses: other/action@v1\n` })).toBe(
      `  - uses: ${CHECKOUT}@${NEW_COMMIT} # v7.0.1\n  - uses: other/action@v1\n`,
    )
  })
})

describe(outdatedActions, () => {
  it("names each repository whose pin is not its latest release, once", () => {
    expect(outdatedActions({ latestOf, root: repository(`${CHECKOUT}@${OLD_COMMIT} # v7.0.0`) })).toStrictEqual([
      { from: "v7.0.0", name: CHECKOUT, to: "v7.0.1" },
    ])
  })

  it("names a pin without a tag by its ref", () => {
    expect(outdatedActions({ latestOf, root: repository(`${CHECKOUT}@${NEW_COMMIT} # v7.0.1`) })).toStrictEqual([
      { from: "v7", name: CHECKOUT, to: "v7.0.1" },
    ])
  })
})

describe(updateActions, () => {
  it("pins every action to its latest release and leaves the files already current untouched", () => {
    const root = repository(`${CHECKOUT}@v7`)

    expect(updateActions({ latestOf, root })).toStrictEqual([{ from: "v7", name: CHECKOUT, to: "v7.0.1" }])
    expect(readFileSync(join(root, WORKFLOW), "utf8")).toBe(
      workflow(`${CHECKOUT}@${NEW_COMMIT} # v7.0.1`).replace(`${CHECKOUT}/subpath@v7`, `${CHECKOUT}/subpath@${NEW_COMMIT} # v7.0.1`),
    )
    expect(readFileSync(join(root, SETUP_ACTION), "utf8")).toBe(SETUP)
    expect(outdatedActions({ latestOf, root })).toStrictEqual([])
  })
})
