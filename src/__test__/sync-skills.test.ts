import { existsSync, mkdirSync, readFileSync, readdirSync, readlinkSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"

import { FAILURE_EXIT_CODE, SUCCESS_EXIT_CODE } from "~/src/platform/executables"
import { AGENTS_SKILLS, CLAUDE_SKILLS, IGNORE_FILE, SKILL_FILE, linkTarget } from "~/src/platform/toolchain/skills"
import { type LockedSkill, SKILL_PACKAGES, vendorIgnore } from "~/src/platform/toolchain/skills-lock"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { SKILLS_INSTALL, SKILLS_UPDATE, linkSkillsByName, syncSkills } from "~/scripts/sync-skills"
import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

const RESEND_SOURCE = "resend/resend-skills"
const ROUTER_SOURCE = "TanStack/router"
const RESEND = "resend"
const START = "react-start"
const MISSING = "missing"
const OWN = "fix-bug"

const locked = ({ skillPath, source }: { readonly skillPath: string; readonly source: string }): LockedSkill => ({
  commit: "1234567",
  computedHash: "a1",
  skillPath,
  source,
})

const SKILLS = {
  [RESEND]: locked({ skillPath: "skills/resend/SKILL.md", source: RESEND_SOURCE }),
  [START]: locked({ skillPath: "packages/react-start/skills/react-start/SKILL.md", source: ROUTER_SOURCE }),
}

const restore = ({ names, root }: { readonly names: readonly string[]; readonly root: string }): void => {
  for (const name of names) {
    mkdirSync(join(root, AGENTS_SKILLS, name), { recursive: true })
    writeFileSync(join(root, AGENTS_SKILLS, name, SKILL_FILE), `# ${name}\n`)
  }
}

describe("linkSkillsByName", () => {
  it("leaves each restored skill one folder deep and links it by name", () => {
    const root = createSkillsRepository({})
    restore({ names: [START, RESEND], root })

    expect(linkSkillsByName({ own: [], root, skills: SKILLS })).toStrictEqual({
      failures: [],
      summary: `Restored 2 skills to ${AGENTS_SKILLS}/<name> and linked each one into ${CLAUDE_SKILLS}/<name>.`,
      warnings: [],
    })
    expect(readdirSync(join(root, CLAUDE_SKILLS)).toSorted(codeUnitOrder)).toStrictEqual([IGNORE_FILE, START, RESEND])
    expect(readFileSync(join(root, AGENTS_SKILLS, IGNORE_FILE), "utf8")).toBe(`/${START}\n/${RESEND}\n`)
    expect(readFileSync(join(root, CLAUDE_SKILLS, IGNORE_FILE), "utf8")).toBe(vendorIgnore(SKILLS))
    expect(readlinkSync(join(root, CLAUDE_SKILLS, START))).toBe(`../../${AGENTS_SKILLS}/${START}`)
    expect(linkTarget(RESEND)).toBe(`../../${AGENTS_SKILLS}/${RESEND}`)
  })

  it("keeps an own skill and its link while it replaces the vendor links", () => {
    const root = createSkillsRepository({})
    restore({ names: [RESEND, OWN], root })
    mkdirSync(join(root, CLAUDE_SKILLS), { recursive: true })
    symlinkSync(linkTarget(OWN), join(root, CLAUDE_SKILLS, OWN))
    symlinkSync("../elsewhere", join(root, CLAUDE_SKILLS, "stale"))
    mkdirSync(join(root, CLAUDE_SKILLS, "stray"))

    linkSkillsByName({ own: [OWN], root, skills: { [RESEND]: SKILLS[RESEND] } })

    expect(readdirSync(join(root, CLAUDE_SKILLS)).toSorted(codeUnitOrder)).toStrictEqual([IGNORE_FILE, OWN, RESEND])
    expect(readlinkSync(join(root, CLAUDE_SKILLS, OWN))).toBe(linkTarget(OWN))
  })

  it("warns about a skill the CLI did not restore and links only the restored ones", () => {
    const root = createSkillsRepository({})
    restore({ names: [RESEND], root })

    expect(linkSkillsByName({ own: [], root, skills: { [MISSING]: SKILLS[RESEND], [RESEND]: SKILLS[RESEND] } })).toStrictEqual({
      failures: [],
      summary: `Restored 1 skills to ${AGENTS_SKILLS}/<name> and linked each one into ${CLAUDE_SKILLS}/<name>.`,
      warnings: [`${MISSING} was not restored by the skills CLI; run bunx skills add for it.`],
    })
    expect(readdirSync(join(root, CLAUDE_SKILLS)).toSorted(codeUnitOrder)).toStrictEqual([IGNORE_FILE, RESEND])
  })
})

const repository = (): string =>
  createSkillsRepository({
    dependencies: { resend: "^6.39.0" },
    files: { [`${AGENTS_SKILLS}/stale/${SKILL_FILE}`]: "", [`${AGENTS_SKILLS}/${OWN}/${SKILL_FILE}`]: "", [`agent/${SKILL_FILE}`]: "" },
    resolved: { resend: "resend@6.40.0" },
    skills: { [RESEND]: SKILLS[RESEND] },
  })

describe("syncSkills", () => {
  it("restores the locked skills without touching the lock or the recorded versions", () => {
    const root = repository()
    const run = vi.fn<(args: readonly string[]) => number>((args) => {
      restore({ names: args === SKILLS_INSTALL ? [RESEND] : [], root })

      return SUCCESS_EXIT_CODE
    })

    expect(syncSkills({ own: [OWN], root, run, update: false }).failures).toStrictEqual([])
    expect(run.mock.calls).toStrictEqual([[SKILLS_INSTALL]])
    expect(existsSync(join(root, AGENTS_SKILLS, "stale"))).toBe(false)
    expect(existsSync(join(root, AGENTS_SKILLS, OWN, SKILL_FILE))).toBe(true)
    expect(existsSync(join(root, "agent"))).toBe(false)
    expect(existsSync(join(root, SKILL_PACKAGES))).toBe(false)
  })

  it("updates the skills and records the versions of the packages they document", () => {
    const root = repository()
    const run = vi.fn<(args: readonly string[]) => number>((args) => {
      restore({ names: args === SKILLS_INSTALL ? [RESEND] : [], root })

      return SUCCESS_EXIT_CODE
    })

    expect(syncSkills({ own: [], root, run, update: true }).summary).toContain("Restored 1 skills")
    expect(run.mock.calls).toStrictEqual([[SKILLS_INSTALL], [SKILLS_UPDATE]])
    const recorded: unknown = JSON.parse(readFileSync(join(root, SKILL_PACKAGES), "utf8"))

    expect(recorded).toStrictEqual({ resend: "6.40.0" })
  })

  it("stops at the first CLI command that fails and records nothing", () => {
    const root = repository()
    const run = vi.fn<() => number>(() => FAILURE_EXIT_CODE)

    expect(syncSkills({ own: [], root, run, update: true })).toStrictEqual({
      failures: [`skills ${SKILLS_INSTALL.join(" ")} failed`],
      summary: "",
      warnings: [],
    })
    expect(run).toHaveBeenCalledOnce()
    expect(existsSync(join(root, SKILL_PACKAGES))).toBe(false)
  })
})
