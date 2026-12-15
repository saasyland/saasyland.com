import { spawnSync } from "node:child_process"
import { mkdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { createSkillsRepository } from "~/src/platform/testing/lib/skills-repository"

import { SKILL_DESCRIPTION_BUDGET, SKILL_SOURCES } from "~/src/data/skills"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/lib/executables"
import { codeUnitOrder } from "~/src/lib/sort-order"

import {
  descriptionProblems,
  ignoreFileProblems,
  installProblems,
  packageProblems,
  skillFolderHash,
  skillProblems,
  sourceProblems,
} from "~/scripts/check-skills"
import { BUN_LOCK, type Dependency, PACKAGE_JSON } from "~/scripts/dependencies"
import { type LockedSkill, SKILLS_LOCK, SKILLS_SYNC_COMMAND, SKILLS_UPDATE_COMMAND, SKILL_PACKAGES } from "~/scripts/skills-lock"
import { AGENTS_SKILLS, CLAUDE_SKILLS, IGNORE_FILE, linkTarget, vendorIgnore } from "~/scripts/sync-skills"

const RESEND_SOURCE = "resend/resend-skills"
const ROUTER_SOURCE = "TanStack/router"
const UNKNOWN_SOURCE = "someone/skills"
const RESEND = "resend"
const START = "react-start"
const OWN = "fix-bug"
const SKILL_FILE = "SKILL.md"
const SKILL_TEXT = "---\nname: skill\ndescription: Use it.\n---\n\n# Skill\n"
const FIXTURE_HASH = "6e8f9b3187efc3e4322afeed75b3afb76d895ff3bcb709b043af3a4e95aa5370"
const SIMPLE_FIXTURE_HASH = "581c7794151b9684fc6bf26a349f6f8a87a93b56eac89365922828ed4f507f73"

const locked = (source: string, skillPath: string, computedHash = ""): LockedSkill => ({
  commit: "1234567",
  computedHash,
  skillPath,
  source,
})

const dependency = (name: string, version: string): Dependency => ({ name, package: name, spec: `^${version}`, version })

const ALL_PACKAGES = [
  dependency("@cloudflare/vite-plugin", "1.70.1"),
  dependency("@polar-sh/sdk", "1.3.2"),
  dependency("@tanstack/react-router", "1.170.46"),
  dependency("@tanstack/react-start", "1.169.7"),
  dependency("@tanstack/react-table", "9.3.1"),
  dependency("better-auth", "1.7.27"),
  dependency("cf", "1.1.0"),
  dependency("react-email", "6.11.16"),
  dependency("resend", "6.39.0"),
]

const RECORDED = Object.fromEntries(ALL_PACKAGES.map(({ name, version }) => [name, version]))

const writeSimpleSkill = (directory: string): void => {
  mkdirSync(join(directory, "references"), { recursive: true })
  mkdirSync(join(directory, ".git"), { recursive: true })
  writeFileSync(join(directory, SKILL_FILE), "# Skill\r\n")
  writeFileSync(join(directory, "references/guide.md"), "Guide\n")
  writeFileSync(join(directory, "metadata.json"), "{}")
  writeFileSync(join(directory, ".git/HEAD"), "x")
}

describe("skillFolderHash", () => {
  it("hashes a skill folder as the skills CLI does, without metadata.json or .git and with Windows line endings normalised", () => {
    const root = createContentDirectory({})
    writeSimpleSkill(join(root, "skill"))

    expect(skillFolderHash(join(root, "skill"))).toBe(SIMPLE_FIXTURE_HASH)
  })

  it("follows links that stay inside the skill, skips the others, breaks cycles and leaves binary files and special files alone", () => {
    const root = createContentDirectory({ "outside.txt": "outside" })
    const skill = join(root, "skill")
    writeSimpleSkill(skill)
    symlinkSync("references/guide.md", join(skill, "linked.md"))
    symlinkSync("references", join(skill, "linked-dir"))
    symlinkSync("../outside.txt", join(skill, "outside.mjs"))
    symlinkSync("missing", join(skill, "broken.md"))
    symlinkSync("..", join(skill, "references/up"))
    symlinkSync("references", join(skill, ".git-link"))
    mkdirSync(join(skill, "refs2"))
    symlinkSync("../references", join(skill, "refs2/.git"))
    writeFileSync(join(skill, "binary.bin"), Buffer.from("a\r\n\0b", "latin1"))
    spawnSync(systemExecutable(SYSTEM_EXECUTABLE.MKFIFO), [join(skill, "pipe")])

    expect(skillFolderHash(skill)).toBe(FIXTURE_HASH)
  })
})

describe("sourceProblems", () => {
  it("names a locked source that SKILL_SOURCES lacks and a mapped source without a skill", () => {
    const skills = Object.fromEntries(
      Object.keys(SKILL_SOURCES)
        .filter((source) => source !== RESEND_SOURCE)
        .map((source) => [source, locked(source, SKILL_FILE)]),
    )

    expect(sourceProblems({ ...skills, unknown: locked(UNKNOWN_SOURCE, SKILL_FILE) })).toStrictEqual([
      `${UNKNOWN_SOURCE} is in ${SKILLS_LOCK} but not in SKILL_SOURCES (src/data/skills.ts): add the packages its skills document`,
      `${RESEND_SOURCE} is in SKILL_SOURCES but no skill in ${SKILLS_LOCK} comes from it: remove it`,
    ])
  })
})

describe("packageProblems", () => {
  it("accepts packages whose versions match the ones the skills were last updated for", () => {
    expect(packageProblems(ALL_PACKAGES, RECORDED)).toStrictEqual([])
  })

  it("asks for a skills update when a documented package moved, has no recorded version or is no longer documented", () => {
    const moved = ALL_PACKAGES.map((each) => (each.name === RESEND ? dependency(RESEND, "6.40.0") : each))
    const { cf, ...withoutCf } = RECORDED

    expect(packageProblems(moved, { ...withoutCf, retired: "1.0.0" })).toStrictEqual([
      `cf ${String(cf)} has no version in ${SKILL_PACKAGES}: run ${SKILLS_UPDATE_COMMAND}`,
      `${RESEND} is 6.40.0 in ${BUN_LOCK}, but the agent skills were last updated for 6.39.0: run ${SKILLS_UPDATE_COMMAND}`,
      `${SKILL_PACKAGES} records retired, which no skill source documents: run ${SKILLS_UPDATE_COMMAND}`,
    ])
  })

  it("names a package pattern that matches no dependency", () => {
    const withoutResend = ALL_PACKAGES.filter(({ name }) => name !== RESEND)
    const recorded = Object.fromEntries(withoutResend.map(({ name, version }) => [name, version]))

    expect(packageProblems(withoutResend, recorded)).toStrictEqual([
      `${RESEND_SOURCE} documents ${RESEND}, which ${PACKAGE_JSON} does not list: remove it from SKILL_SOURCES`,
    ])
  })
})

const installSkill = (root: string, name: string, text = SKILL_TEXT): string => {
  const directory = join(root, AGENTS_SKILLS, name)
  mkdirSync(directory, { recursive: true })
  writeFileSync(join(directory, SKILL_FILE), text)

  return skillFolderHash(directory)
}

const linkSkill = (root: string, name: string): void => {
  mkdirSync(join(root, CLAUDE_SKILLS), { recursive: true })
  symlinkSync(linkTarget(name), join(root, CLAUDE_SKILLS, name))
}

const installedRepository = (): { root: string; skills: Record<string, LockedSkill> } => {
  const root = createContentDirectory({})
  const resendHash = installSkill(root, RESEND)
  const startHash = installSkill(root, START)
  linkSkill(root, RESEND)
  linkSkill(root, START)

  return {
    root,
    skills: {
      [RESEND]: locked(RESEND_SOURCE, "skills/resend/SKILL.md", resendHash),
      [START]: locked(ROUTER_SOURCE, "packages/react-start/skills/react-start/SKILL.md", startHash),
    },
  }
}

describe("installProblems", () => {
  it("has nothing to check before the skills are installed", () => {
    expect(installProblems(createContentDirectory({}), { [RESEND]: locked(RESEND_SOURCE, SKILL_FILE) })).toStrictEqual([])
  })

  it("accepts skills installed one folder deep exactly as locked and linked by name", () => {
    const { root, skills } = installedRepository()

    expect(installProblems(root, skills)).toStrictEqual([])
  })

  it("names a skill that is missing, edited, nested or not locked, and a link that is missing, wrong or extra", () => {
    const { root, skills } = installedRepository()
    writeFileSync(join(root, AGENTS_SKILLS, RESEND, SKILL_FILE), "---\ndescription: Edited.\n---\n")
    rmSync(join(root, AGENTS_SKILLS, START), { recursive: true })
    installSkill(root, "tanstack/table-state")
    mkdirSync(join(root, AGENTS_SKILLS, ".staging"))
    unlinkSync(join(root, CLAUDE_SKILLS, START))
    mkdirSync(join(root, CLAUDE_SKILLS, START))
    unlinkSync(join(root, CLAUDE_SKILLS, RESEND))
    symlinkSync("../elsewhere", join(root, CLAUDE_SKILLS, RESEND))
    linkSkill(root, "extra")

    expect(installProblems(root, skills).toSorted(codeUnitOrder)).toStrictEqual(
      [
        `${AGENTS_SKILLS}/${RESEND} differs from ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND} to restore it`,
        `${AGENTS_SKILLS}/${START}/${SKILL_FILE} is missing: run ${SKILLS_SYNC_COMMAND}`,
        `${AGENTS_SKILLS}/tanstack holds skills a folder deeper than ${AGENTS_SKILLS}/<name>/${SKILL_FILE}, where agents do not find them: run ${SKILLS_SYNC_COMMAND}`,
        `${AGENTS_SKILLS}/.staging is not in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`,
        `${CLAUDE_SKILLS}/${START} does not link to ${AGENTS_SKILLS}/${START}: run ${SKILLS_SYNC_COMMAND}`,
        `${CLAUDE_SKILLS}/${RESEND} does not link to ${AGENTS_SKILLS}/${RESEND}: run ${SKILLS_SYNC_COMMAND}`,
        `${CLAUDE_SKILLS}/extra is not a locked skill: run ${SKILLS_SYNC_COMMAND}`,
      ].toSorted(codeUnitOrder),
    )
  })

  it("names a stray file beside the skills, a missing link and a missing links directory", () => {
    const { root, skills } = installedRepository()
    writeFileSync(join(root, AGENTS_SKILLS, "notes.md"), "")
    unlinkSync(join(root, CLAUDE_SKILLS, RESEND))

    expect(installProblems(root, skills)).toStrictEqual([
      `${AGENTS_SKILLS}/notes.md is not in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`,
      `${CLAUDE_SKILLS}/${RESEND} does not link to ${AGENTS_SKILLS}/${RESEND}: run ${SKILLS_SYNC_COMMAND}`,
    ])

    rmSync(join(root, CLAUDE_SKILLS), { recursive: true })

    expect(installProblems(root, skills)).toStrictEqual([
      `${AGENTS_SKILLS}/notes.md is not in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`,
      `${CLAUDE_SKILLS} is missing: run ${SKILLS_SYNC_COMMAND}`,
    ])
  })
})

describe("installProblems with own skills", () => {
  it("checks only the own skills' descriptions while no vendor skill is installed, as in CI", () => {
    const root = createContentDirectory({})
    installSkill(root, OWN, "# No frontmatter\n")

    expect(installProblems(root, { [RESEND]: locked(RESEND_SOURCE, SKILL_FILE) }, [OWN])).toStrictEqual([
      `${AGENTS_SKILLS}/${OWN}/${SKILL_FILE} has no description, so agents cannot tell when to use it`,
    ])
  })

  it("leaves an own skill, its link and the ignore files alone beside the installed vendor skills", () => {
    const { root, skills } = installedRepository()
    installSkill(root, OWN)
    linkSkill(root, OWN)
    writeFileSync(join(root, AGENTS_SKILLS, IGNORE_FILE), vendorIgnore(skills))
    writeFileSync(join(root, CLAUDE_SKILLS, IGNORE_FILE), vendorIgnore(skills))

    expect(installProblems(root, skills, [OWN])).toStrictEqual([])
  })
})

describe("ignoreFileProblems", () => {
  it("accepts ignore files that name exactly the locked skills and names a missing or stale one", () => {
    const { root, skills } = installedRepository()
    writeFileSync(join(root, AGENTS_SKILLS, IGNORE_FILE), vendorIgnore(skills))
    writeFileSync(join(root, CLAUDE_SKILLS, IGNORE_FILE), `/${RESEND}\n`)

    expect(ignoreFileProblems(root, skills)).toStrictEqual([
      `${CLAUDE_SKILLS}/${IGNORE_FILE} must ignore exactly the skills in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`,
    ])

    rmSync(join(root, AGENTS_SKILLS, IGNORE_FILE))
    writeFileSync(join(root, CLAUDE_SKILLS, IGNORE_FILE), vendorIgnore(skills))

    expect(ignoreFileProblems(root, skills)).toStrictEqual([
      `${AGENTS_SKILLS}/${IGNORE_FILE} must ignore exactly the skills in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`,
    ])
  })
})

describe("descriptionProblems", () => {
  it("accepts descriptions that fit the listing budget together", () => {
    const root = createContentDirectory({})
    installSkill(root, RESEND, `---\ndescription: ${"a".repeat(SKILL_DESCRIPTION_BUDGET)}\n---\n`)

    expect(descriptionProblems(join(root, AGENTS_SKILLS), [RESEND, START])).toStrictEqual([])
  })

  it("leaves out the description of a skill that only a person starts", () => {
    const root = createContentDirectory({})
    installSkill(root, RESEND, `---\ndescription: ${"a".repeat(SKILL_DESCRIPTION_BUDGET)}\n---\n`)
    installSkill(root, OWN, "---\ndescription: b\ndisable-model-invocation: true\n---\n")

    expect(descriptionProblems(join(root, AGENTS_SKILLS), [RESEND, OWN])).toStrictEqual([])
  })

  it("names a skill without a description and descriptions that pass the budget together", () => {
    const root = createContentDirectory({})
    installSkill(root, RESEND, `---\ndescription: ${"a".repeat(SKILL_DESCRIPTION_BUDGET)}\n---\n`)
    installSkill(root, START, "# No frontmatter\n")
    installSkill(root, "table-state", "---\ndescription: b\n---\n")

    expect(descriptionProblems(join(root, AGENTS_SKILLS), [RESEND, START, "table-state"])).toStrictEqual([
      `${AGENTS_SKILLS}/${START}/${SKILL_FILE} has no description, so agents cannot tell when to use it`,
      `The skills' descriptions take ${String(SKILL_DESCRIPTION_BUDGET + 1)} characters, more than the ${String(SKILL_DESCRIPTION_BUDGET)} that fit in an agent's skill listing: drop skills from ${SKILLS_LOCK}`,
    ])
  })
})

describe("skillProblems", () => {
  it("checks the sources, the package versions and the installed skills of a repository", () => {
    const root = createSkillsRepository({
      dependencies: { resend: "^6.40.0" },
      recorded: { resend: "6.39.0" },
      resolved: { resend: "resend@6.40.0" },
      skills: { [RESEND]: locked(RESEND_SOURCE, "skills/resend/SKILL.md") },
    })

    expect(skillProblems(root)).toContain(
      `${RESEND} is 6.40.0 in ${BUN_LOCK}, but the agent skills were last updated for 6.39.0: run ${SKILLS_UPDATE_COMMAND}`,
    )
    expect(skillProblems(root)).toContain(`${ROUTER_SOURCE} is in SKILL_SOURCES but no skill in ${SKILLS_LOCK} comes from it: remove it`)
  })
})
