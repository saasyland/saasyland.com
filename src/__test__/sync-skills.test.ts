import { existsSync, mkdirSync, readFileSync, readdirSync, readlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"

import { AGENTS_SKILLS, CLAUDE_SKILLS, linkTarget } from "~/src/platform/toolchain/skills"
import { type LockedSkill, SKILL_PACKAGES } from "~/src/platform/toolchain/skills-lock"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { SKILLS_INSTALL, SKILLS_UPDATE, linkSkillsByName, syncSkills } from "~/scripts/sync-skills"
import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

const RESEND_SOURCE = "resend/resend-skills"
const ROUTER_SOURCE = "TanStack/router"
const RESEND = "resend"
const START = "react-start"
const MISSING = "missing"
const SKILL_FILE = "SKILL.md"
const FAILED = 1
const PASSED = 0

const locked = (source: string, skillPath: string): LockedSkill => ({ commit: "1234567", computedHash: "a1", skillPath, source })

const SKILLS = {
  [RESEND]: locked(RESEND_SOURCE, "skills/resend/SKILL.md"),
  [START]: locked(ROUTER_SOURCE, "packages/react-start/skills/react-start/SKILL.md"),
}

const restore = (root: string, names: readonly string[]): void => {
  for (const name of names) {
    mkdirSync(join(root, AGENTS_SKILLS, name), { recursive: true })
    writeFileSync(join(root, AGENTS_SKILLS, name, SKILL_FILE), `# ${name}\n`)
  }
}

describe("linkSkillsByName", () => {
  it("leaves each restored skill one folder deep and links it by name", () => {
    const root = createSkillsRepository({})
    restore(root, [START, RESEND])

    expect(linkSkillsByName(root, SKILLS)).toStrictEqual({
      failures: [],
      summary: `Restored 2 skills to ${AGENTS_SKILLS}/<name> and linked each one into ${CLAUDE_SKILLS}/<name>.`,
      warnings: [],
    })
    expect(readdirSync(join(root, CLAUDE_SKILLS)).toSorted(codeUnitOrder)).toStrictEqual([START, RESEND])
    expect(readlinkSync(join(root, CLAUDE_SKILLS, START))).toBe(`../../${AGENTS_SKILLS}/${START}`)
    expect(linkTarget(RESEND)).toBe(`../../${AGENTS_SKILLS}/${RESEND}`)
  })

  it("warns about a skill the CLI did not restore and links only the restored ones", () => {
    const root = createSkillsRepository({})
    restore(root, [RESEND])

    expect(linkSkillsByName(root, { [MISSING]: SKILLS[RESEND], [RESEND]: SKILLS[RESEND] })).toStrictEqual({
      failures: [],
      summary: `Restored 1 skills to ${AGENTS_SKILLS}/<name> and linked each one into ${CLAUDE_SKILLS}/<name>.`,
      warnings: [`${MISSING} was not restored by the skills CLI; run bunx skills add for it.`],
    })
    expect(readdirSync(join(root, CLAUDE_SKILLS))).toStrictEqual([RESEND])
  })
})

const repository = (): string =>
  createSkillsRepository({
    dependencies: { resend: "^6.39.0" },
    files: { [`${AGENTS_SKILLS}/stale/${SKILL_FILE}`]: "", [`agent/${SKILL_FILE}`]: "" },
    resolved: { resend: "resend@6.40.0" },
    skills: { [RESEND]: SKILLS[RESEND] },
  })

describe("syncSkills", () => {
  it("restores the locked skills without touching the lock or the recorded versions", () => {
    const root = repository()
    const run = vi.fn((args: readonly string[]) => {
      restore(root, args === SKILLS_INSTALL ? [RESEND] : [])

      return PASSED
    })

    expect(syncSkills({ root, run, update: false }).failures).toStrictEqual([])
    expect(run.mock.calls).toStrictEqual([[SKILLS_INSTALL]])
    expect(existsSync(join(root, AGENTS_SKILLS, "stale"))).toBe(false)
    expect(existsSync(join(root, "agent"))).toBe(false)
    expect(existsSync(join(root, SKILL_PACKAGES))).toBe(false)
  })

  it("updates the skills and records the versions of the packages they document", () => {
    const root = repository()
    const run = vi.fn((args: readonly string[]) => {
      restore(root, args === SKILLS_INSTALL ? [RESEND] : [])

      return PASSED
    })

    expect(syncSkills({ root, run, update: true }).summary).toContain("Restored 1 skills")
    expect(run.mock.calls).toStrictEqual([[SKILLS_INSTALL], [SKILLS_UPDATE]])
    const recorded: unknown = JSON.parse(readFileSync(join(root, SKILL_PACKAGES), "utf8"))

    expect(recorded).toStrictEqual({ resend: "6.40.0" })
  })

  it("stops at the first CLI command that fails and records nothing", () => {
    const root = repository()
    const run = vi.fn(() => FAILED)

    expect(syncSkills({ root, run, update: true })).toStrictEqual({
      failures: [`skills ${SKILLS_INSTALL.join(" ")} failed`],
      summary: "",
      warnings: [],
    })
    expect(run).toHaveBeenCalledOnce()
    expect(existsSync(join(root, SKILL_PACKAGES))).toBe(false)
  })
})
