import { existsSync, mkdirSync, readFileSync, readdirSync, readlinkSync, symlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { linkTarget } from "~/src/lib/dependencies/skills"
import { vendorIgnore } from "~/src/lib/dependencies/skills-lock"

import { linkSkillsByName, syncSkills } from "~/scripts/sync-skills"
import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

const RESEND_SOURCE = "resend/resend-skills"
const ROUTER_SOURCE = "TanStack/router"
const RESEND = "resend"
const START = "react-start"
const MISSING = "missing"
const OWN = "fix-bug"

const locked = ({ skillPath, source }: { readonly skillPath: string; readonly source: string }): Dependencies["lockedSkill"] => ({
  commit: "1234567",
  computedHash: "a1",
  skillPath,
  source,
})

const RESTORED_SKILLS = {
  [RESEND]: locked({ skillPath: "skills/resend/SKILL.md", source: RESEND_SOURCE }),
  [START]: locked({ skillPath: "packages/react-start/skills/react-start/SKILL.md", source: ROUTER_SOURCE }),
}

const restore = ({ names, root }: { readonly names: readonly string[]; readonly root: string }): void => {
  for (const name of names) {
    mkdirSync(join(root, AGENT_FILES.AGENTS.SKILLS, name), { recursive: true })
    writeFileSync(join(root, AGENT_FILES.AGENTS.SKILLS, name, AGENT_FILES.SKILL.FILE), `# ${name}\n`)
  }
}

describe(linkSkillsByName, () => {
  it("leaves each restored skill one folder deep and links it by name", () => {
    const root = createSkillsRepository({})
    restore({ names: [START, RESEND], root })

    expect(linkSkillsByName({ own: [], root, skills: RESTORED_SKILLS })).toStrictEqual({
      summary: `Restored 2 skills to ${AGENT_FILES.AGENTS.SKILLS}/<name> and linked each one into ${SKILLS.CLAUDE_DIRECTORY}/<name>.`,
      warnings: [],
    })
    expect(readdirSync(join(root, SKILLS.CLAUDE_DIRECTORY)).toSorted(codeUnitOrder)).toStrictEqual([SKILLS.IGNORE_FILE, START, RESEND])
    expect(readFileSync(join(root, AGENT_FILES.AGENTS.SKILLS, SKILLS.IGNORE_FILE), "utf8")).toBe(`/${START}\n/${RESEND}\n`)
    expect(readFileSync(join(root, SKILLS.CLAUDE_DIRECTORY, SKILLS.IGNORE_FILE), "utf8")).toBe(vendorIgnore(RESTORED_SKILLS))
    expect(readlinkSync(join(root, SKILLS.CLAUDE_DIRECTORY, START))).toBe(`../../${AGENT_FILES.AGENTS.SKILLS}/${START}`)
    expect(linkTarget(RESEND)).toBe(`../../${AGENT_FILES.AGENTS.SKILLS}/${RESEND}`)
  })

  it("keeps an own skill and its link while it replaces the vendor links", () => {
    const root = createSkillsRepository({})
    restore({ names: [RESEND, OWN], root })
    mkdirSync(join(root, SKILLS.CLAUDE_DIRECTORY), { recursive: true })
    symlinkSync(linkTarget(OWN), join(root, SKILLS.CLAUDE_DIRECTORY, OWN))
    symlinkSync("../elsewhere", join(root, SKILLS.CLAUDE_DIRECTORY, "stale"))
    mkdirSync(join(root, SKILLS.CLAUDE_DIRECTORY, "stray"))

    linkSkillsByName({ own: [OWN], root, skills: { [RESEND]: RESTORED_SKILLS[RESEND] } })

    expect(readdirSync(join(root, SKILLS.CLAUDE_DIRECTORY)).toSorted(codeUnitOrder)).toStrictEqual([SKILLS.IGNORE_FILE, OWN, RESEND])
    expect(readlinkSync(join(root, SKILLS.CLAUDE_DIRECTORY, OWN))).toBe(linkTarget(OWN))
  })

  it("warns about a skill the CLI did not restore and links only the restored ones", () => {
    const root = createSkillsRepository({})
    restore({ names: [RESEND], root })

    expect(
      linkSkillsByName({ own: [], root, skills: { [MISSING]: RESTORED_SKILLS[RESEND], [RESEND]: RESTORED_SKILLS[RESEND] } }),
    ).toStrictEqual({
      summary: `Restored 1 skills to ${AGENT_FILES.AGENTS.SKILLS}/<name> and linked each one into ${SKILLS.CLAUDE_DIRECTORY}/<name>.`,
      warnings: [`${MISSING} was not restored by the skills CLI; run bunx skills add for it.`],
    })
    expect(readdirSync(join(root, SKILLS.CLAUDE_DIRECTORY)).toSorted(codeUnitOrder)).toStrictEqual([SKILLS.IGNORE_FILE, RESEND])
  })
})

const repository = (): string =>
  createSkillsRepository({
    dependencies: { resend: "^6.39.0" },
    files: {
      [`${AGENT_FILES.AGENTS.SKILLS}/stale/${AGENT_FILES.SKILL.FILE}`]: "",
      [`${AGENT_FILES.AGENTS.SKILLS}/${OWN}/${AGENT_FILES.SKILL.FILE}`]: "",
      [`agent/${AGENT_FILES.SKILL.FILE}`]: "",
    },
    resolved: { resend: "resend@6.40.0" },
    skills: { [RESEND]: RESTORED_SKILLS[RESEND] },
  })

const skillsCli = (root: string) =>
  vi.fn<(args: readonly string[]) => number>((args) => {
    if (args === SKILLS.CLI_ARGUMENTS.INSTALL) {
      restore({ names: [RESEND], root })
    }

    return PROGRAMS.EXIT_CODE.SUCCESS
  })

describe(syncSkills, () => {
  it("restores the locked skills without touching the lock or the recorded versions", () => {
    const root = repository()
    const run = skillsCli(root)

    expect(syncSkills({ own: [OWN], root, run, update: false }).failure).toBeUndefined()
    expect(run.mock.calls).toStrictEqual([[SKILLS.CLI_ARGUMENTS.INSTALL]])
    expect(existsSync(join(root, AGENT_FILES.AGENTS.SKILLS, "stale"))).toBe(false)
    expect(existsSync(join(root, AGENT_FILES.AGENTS.SKILLS, OWN, AGENT_FILES.SKILL.FILE))).toBe(true)
    expect(existsSync(join(root, "agent"))).toBe(false)
    expect(existsSync(join(root, SKILLS.PACKAGES_FILE))).toBe(false)
  })

  it("updates the skills and records the versions of the packages they document", () => {
    const root = repository()
    const run = skillsCli(root)

    expect(syncSkills({ own: [], root, run, update: true }).summary).toContain("Restored 1 skills")
    expect(run.mock.calls).toStrictEqual([[SKILLS.CLI_ARGUMENTS.INSTALL], [SKILLS.CLI_ARGUMENTS.UPDATE]])

    const recorded: unknown = JSON.parse(readFileSync(join(root, SKILLS.PACKAGES_FILE), "utf8"))

    expect(recorded).toStrictEqual({ resend: "6.40.0" })
  })

  it("stops at the first CLI command that fails and records nothing", () => {
    const root = repository()
    const run = vi.fn<() => number>(() => PROGRAMS.EXIT_CODE.FAILURE)

    expect(syncSkills({ own: [], root, run, update: true })).toStrictEqual({
      failure: `skills ${SKILLS.CLI_ARGUMENTS.INSTALL.join(" ")} failed`,
      warnings: [],
    })
    expect(run).toHaveBeenCalledOnce()
    expect(existsSync(join(root, SKILLS.PACKAGES_FILE))).toBe(false)
  })
})
