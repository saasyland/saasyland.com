import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"

import { type Dependency, VITE_PLUS } from "~/src/platform/toolchain/dependencies"
import type { LatestRelease } from "~/src/platform/toolchain/github-actions"
import { SKILLS_UPDATE_SCRIPT } from "~/src/platform/toolchain/skills"
import { TSCONFIG_DEPRECATIONS } from "~/src/platform/toolchain/tsconfig-deprecations"

import { MIGRATE_OPTIONS, pinnedReport, updateCommands, updateDependencies } from "~/scripts/update-dependencies"
import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

const RESEND = "resend"
const BETTER_AUTH = "better-auth"
const PASSED = 0
const FAILED = 1
const SKILLS_UPDATE_COMMAND = [...SKILLS_UPDATE_SCRIPT]

const dependency = ({ name, spec, version }: { readonly name: string; readonly spec: string; readonly version: string }): Dependency => ({
  name,
  package: name,
  spec,
  version,
})

const RANGE = dependency({ name: RESEND, spec: "^6.39.0", version: "6.39.0" })
const PINNED = dependency({ name: BETTER_AUTH, spec: "1.7.27", version: "1.7.27" })
const TOOLCHAIN = dependency({ name: VITE_PLUS, spec: "1.7.0", version: "1.7.0" })

describe("updateCommands", () => {
  it("moves every range to its latest release, leaves the pins and then updates the agent skills", () => {
    expect(updateCommands({ dependencies: [RANGE, PINNED, TOOLCHAIN], latestVitePlus: "1.7.0" })).toStrictEqual([
      ["update", "--latest", RESEND],
      SKILLS_UPDATE_COMMAND,
    ])
  })

  it("runs the migrator of a newer Vite+ release first", () => {
    expect(updateCommands({ dependencies: [RANGE, TOOLCHAIN], latestVitePlus: "1.8.0" })).toStrictEqual([
      ["x", `--package=${VITE_PLUS}@1.8.0`, "vp", "migrate", ...MIGRATE_OPTIONS],
      ["update", "--latest", RESEND],
      SKILLS_UPDATE_COMMAND,
    ])
  })

  it("never runs a bare bun update, which would move the pins too", () => {
    expect(updateCommands({ dependencies: [PINNED], latestVitePlus: "1.8.0" })).toStrictEqual([SKILLS_UPDATE_COMMAND])
  })
})

describe("pinnedReport", () => {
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
    devDependencies: { [VITE_PLUS]: "1.7.0" },
    files: { [TSCONFIG_DEPRECATIONS]: "[]\n", [WORKFLOW]: `steps:\n  - uses: ${CHECKOUT}@v7\n` },
    resolved: { [BETTER_AUTH]: `${BETTER_AUTH}@1.7.27`, [RESEND]: `${RESEND}@6.39.0`, [VITE_PLUS]: `${VITE_PLUS}@1.7.0` },
  })

const latestOf = (name: string): Promise<string> => Promise.resolve(name === BETTER_AUTH ? "1.7.30" : "1.7.0")

const releaseOf: LatestRelease = () => ({ commit: CHECKOUT_COMMIT, version: "v7.0.1" })

const schemaOf = (): Promise<unknown> =>
  Promise.resolve({
    definitions: {
      compilerOptionsDefinition: {
        properties: { compilerOptions: { anyOf: [{ properties: { baseUrl: { deprecated: true }, strict: {} } }] } },
      },
    },
  })

describe("updateDependencies", () => {
  it("runs every update command, pins the GitHub Actions to their latest releases, records the deprecated tsconfig options and then names the pins that have a newer release", async () => {
    const root = repository()
    const run = vi.fn(() => PASSED)

    await expect(updateDependencies({ latestOf, releaseOf, root, run, schemaOf })).resolves.toStrictEqual({
      actions: [{ from: "v7", name: CHECKOUT, to: "v7.0.1" }],
      pinned: [`${BETTER_AUTH} is pinned to 1.7.27; 1.7.30 is out. Read why it is pinned in the Dependencies docs before moving it.`],
    })
    expect(run.mock.calls).toStrictEqual([[["update", "--latest", RESEND]], [SKILLS_UPDATE_COMMAND]])
    expect(readFileSync(join(root, WORKFLOW), "utf8")).toBe(`steps:\n  - uses: ${CHECKOUT}@${CHECKOUT_COMMIT} # v7.0.1\n`)
    expect(readFileSync(join(root, TSCONFIG_DEPRECATIONS), "utf8")).toBe('[\n  "baseUrl"\n]\n')
  })

  it("stops at the first command that fails, before the skills are updated", async () => {
    const run = vi.fn(() => FAILED)

    await expect(updateDependencies({ latestOf, releaseOf, root: repository(), run, schemaOf })).rejects.toThrow(
      `bun update --latest ${RESEND} failed`,
    )
    expect(run).toHaveBeenCalledOnce()
  })
})
