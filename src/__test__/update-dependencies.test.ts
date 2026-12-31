import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"

import { pinnedReport, updateCommands, updateDependencies } from "~/scripts/update-dependencies"
import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

const RESEND = "resend"
const BETTER_AUTH = "better-auth"
const PASSED = 0
const FAILED = 1
const AUDIT_FIX_COMMAND = [...DEPENDENCIES.AUDIT_FIX_SCRIPT]
const SKILLS_UPDATE_COMMAND = [...SKILLS.UPDATE_SCRIPT]

const dependency = ({
  name,
  spec,
  version,
}: {
  readonly name: string
  readonly spec: string
  readonly version: string
}): Dependencies["dependency"] => ({
  name,
  package: name,
  spec,
  version,
})

const RANGE = dependency({ name: RESEND, spec: "^6.39.0", version: "6.39.0" })
const PINNED = dependency({ name: BETTER_AUTH, spec: "1.7.27", version: "1.7.27" })
const TOOLCHAIN = dependency({ name: DEPENDENCIES.VITE_PLUS, spec: "1.7.0", version: "1.7.0" })

describe(updateCommands, () => {
  it("moves every range to its latest release, leaves the pins, then takes the fixes of advisories and updates the agent skills", () => {
    expect(updateCommands({ dependencies: [RANGE, PINNED, TOOLCHAIN], latestVitePlus: "1.7.0" })).toStrictEqual([
      ["update", "--latest", RESEND],
      AUDIT_FIX_COMMAND,
      SKILLS_UPDATE_COMMAND,
    ])
  })

  it("runs the migrator of a newer Vite+ release first", () => {
    expect(updateCommands({ dependencies: [RANGE, TOOLCHAIN], latestVitePlus: "1.8.0" })).toStrictEqual([
      ["x", `--package=${DEPENDENCIES.VITE_PLUS}@1.8.0`, "vp", "migrate", ...DEPENDENCIES.MIGRATE_OPTIONS],
      ["update", "--latest", RESEND],
      AUDIT_FIX_COMMAND,
      SKILLS_UPDATE_COMMAND,
    ])
  })

  it("never runs a bare bun update, which would move the pins too", () => {
    expect(updateCommands({ dependencies: [PINNED], latestVitePlus: "1.8.0" })).toStrictEqual([AUDIT_FIX_COMMAND, SKILLS_UPDATE_COMMAND])
  })
})

describe(pinnedReport, () => {
  it("names each pinned package with a newer release, and nothing the update command already moved", () => {
    expect(
      pinnedReport([
        { ...PINNED, latest: "1.7.30" },
        { ...RANGE, latest: "6.40.0" },
        { ...TOOLCHAIN, latest: "1.8.0" },
      ]),
    ).toStrictEqual([`${BETTER_AUTH} is pinned to 1.7.27; 1.7.30 is out. Read why it is pinned in the Dependencies docs before moving it.`])
  })
})

const CHECKOUT = "actions/checkout"
const CHECKOUT_COMMIT = "a".repeat(40)
const WORKFLOW = ".github/workflows/ci.yml"

const repository = (): string =>
  createSkillsRepository({
    dependencies: { [BETTER_AUTH]: "1.7.27", [RESEND]: "^6.39.0" },
    devDependencies: { [DEPENDENCIES.VITE_PLUS]: "1.7.0" },
    files: { [WORKFLOW]: `steps:\n  - uses: ${CHECKOUT}@v7\n` },
    resolved: {
      [BETTER_AUTH]: `${BETTER_AUTH}@1.7.27`,
      [RESEND]: `${RESEND}@6.39.0`,
      [DEPENDENCIES.VITE_PLUS]: `${DEPENDENCIES.VITE_PLUS}@1.7.0`,
    },
  })

const latestOf = (name: string): Promise<string> => Promise.resolve(name === BETTER_AUTH ? "1.7.30" : "1.7.0")

const releaseOf: Dependencies["latestRelease"] = () => ({ commit: CHECKOUT_COMMIT, version: "v7.0.1" })

describe(updateDependencies, () => {
  it("runs every update command, pins the GitHub Actions to their latest releases and then names the pins that have a newer release", async () => {
    const root = repository()
    const run = vi.fn<() => number>(() => PASSED)

    await expect(updateDependencies({ latestOf, releaseOf, root, run })).resolves.toStrictEqual({
      actions: [{ from: "v7", name: CHECKOUT, to: "v7.0.1" }],
      pinned: [`${BETTER_AUTH} is pinned to 1.7.27; 1.7.30 is out. Read why it is pinned in the Dependencies docs before moving it.`],
    })
    expect(run.mock.calls).toStrictEqual([[["update", "--latest", RESEND]], [AUDIT_FIX_COMMAND], [SKILLS_UPDATE_COMMAND]])
    expect(readFileSync(join(root, WORKFLOW), "utf8")).toBe(`steps:\n  - uses: ${CHECKOUT}@${CHECKOUT_COMMIT} # v7.0.1\n`)
  })

  it("stops at the first command that fails, before the skills are updated", async () => {
    const run = vi.fn<() => number>(() => FAILED)

    await expect(updateDependencies({ latestOf, releaseOf, root: repository(), run })).rejects.toThrow(
      `bun update --latest ${RESEND} failed`,
    )
    expect(run).toHaveBeenCalledOnce()
  })
})
