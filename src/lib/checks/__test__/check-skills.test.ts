import { spawnSync } from "node:child_process"
import { mkdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { AGENTS_SKILLS } from "~/src/modules/_core/constants/agent-files"

import {
  checkSkills,
  descriptionProblems,
  ignoreFileProblems,
  installProblems,
  packageProblems,
  skillFolderHash,
  skillProblems,
  sourceProblems,
} from "~/src/lib/checks/check-skills"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { BUN_LOCK, type Dependency, PACKAGE_JSON } from "~/src/lib/dependencies/packages"
import { CLAUDE_SKILLS, IGNORE_FILE, SKILL_DESCRIPTION_BUDGET, SKILL_SOURCES, linkTarget } from "~/src/lib/dependencies/skills"
import {
  type LockedSkill,
  SKILLS_LOCK,
  SKILLS_SYNC_COMMAND,
  SKILLS_UPDATE_COMMAND,
  SKILL_PACKAGES,
  vendorIgnore,
} from "~/src/lib/dependencies/skills-lock"
import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, systemExecutable } from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"

import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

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

const locked = ({
  computedHash = "",
  skillPath,
  source,
}: {
  readonly computedHash?: string
  readonly skillPath: string
  readonly source: string
}): LockedSkill => ({
  commit: "1234567",
  computedHash,
  skillPath,
  source,
})

const dependency = ({ name, version }: { readonly name: string; readonly version: string }): Dependency => ({
  name,
  package: name,
  spec: `^${version}`,
  version,
})

const ALL_PACKAGES = [
  dependency({ name: "@cloudflare/vite-plugin", version: "1.70.1" }),
  dependency({ name: "@polar-sh/sdk", version: "1.3.2" }),
  dependency({ name: "@tanstack/react-router", version: "1.170.46" }),
  dependency({ name: "@tanstack/react-start", version: "1.169.7" }),
  dependency({ name: "@tanstack/react-table", version: "9.3.1" }),
  dependency({ name: "better-auth", version: "1.7.27" }),
  dependency({ name: "cf", version: "1.1.0" }),
  dependency({ name: "react-email", version: "6.11.16" }),
  dependency({ name: "resend", version: "6.39.0" }),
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
    spawnSync(systemExecutable({ name: SYSTEM_EXECUTABLE.MKFIFO }), [join(skill, "pipe")])

    expect(skillFolderHash(skill)).toBe(FIXTURE_HASH)
  })
})

describe("sourceProblems", () => {
  it("names a locked source that SKILL_SOURCES lacks and a mapped source without a skill", () => {
    const skills = Object.fromEntries(
      Object.keys(SKILL_SOURCES)
        .filter((source) => source !== RESEND_SOURCE)
        .map((source) => [source, locked({ skillPath: SKILL_FILE, source })]),
    )

    expect(sourceProblems({ ...skills, unknown: locked({ skillPath: SKILL_FILE, source: UNKNOWN_SOURCE }) })).toStrictEqual([
      `${UNKNOWN_SOURCE} is in ${SKILLS_LOCK} but not in SKILL_SOURCES (src/lib/dependencies/skills.ts): add the packages its skills document`,
      `${RESEND_SOURCE} is in SKILL_SOURCES but no skill in ${SKILLS_LOCK} comes from it: remove it`,
    ])
  })
})

describe("packageProblems", () => {
  it("accepts packages whose versions match the ones the skills were last updated for", () => {
    expect(packageProblems({ dependencies: ALL_PACKAGES, recorded: RECORDED })).toStrictEqual([])
  })

  it("asks for a skills update when a documented package moved, has no recorded version or is no longer documented", () => {
    const moved = [...ALL_PACKAGES.filter(({ name }) => name !== RESEND), dependency({ name: RESEND, version: "6.40.0" })]
    const { cf, ...withoutCf } = RECORDED

    expect(packageProblems({ dependencies: moved, recorded: { ...withoutCf, retired: "1.0.0" } })).toStrictEqual([
      `cf ${cf} has no version in ${SKILL_PACKAGES}: run ${SKILLS_UPDATE_COMMAND}`,
      `${RESEND} is 6.40.0 in ${BUN_LOCK}, but the agent skills were last updated for 6.39.0: run ${SKILLS_UPDATE_COMMAND}`,
      `${SKILL_PACKAGES} records retired, which no skill source documents: run ${SKILLS_UPDATE_COMMAND}`,
    ])
  })

  it("names a package pattern that matches no dependency", () => {
    const withoutResend = ALL_PACKAGES.filter(({ name }) => name !== RESEND)
    const recorded = Object.fromEntries(withoutResend.map(({ name, version }) => [name, version]))

    expect(packageProblems({ dependencies: withoutResend, recorded })).toStrictEqual([
      `${RESEND_SOURCE} documents ${RESEND}, which ${PACKAGE_JSON} does not list: remove it from SKILL_SOURCES`,
    ])
  })
})

const installSkill = ({
  name,
  root,
  text = SKILL_TEXT,
}: {
  readonly name: string
  readonly root: string
  readonly text?: string
}): string => {
  const directory = join(root, AGENTS_SKILLS, name)
  mkdirSync(directory, { recursive: true })
  writeFileSync(join(directory, SKILL_FILE), text)

  return skillFolderHash(directory)
}

const linkSkill = ({ name, root }: { readonly name: string; readonly root: string }): void => {
  mkdirSync(join(root, CLAUDE_SKILLS), { recursive: true })
  symlinkSync(linkTarget(name), join(root, CLAUDE_SKILLS, name))
}

const installedRepository = (): { root: string; skills: Record<string, LockedSkill> } => {
  const root = createContentDirectory({})
  const resendHash = installSkill({ name: RESEND, root })
  const startHash = installSkill({ name: START, root })
  linkSkill({ name: RESEND, root })
  linkSkill({ name: START, root })

  return {
    root,
    skills: {
      [RESEND]: locked({ computedHash: resendHash, skillPath: "skills/resend/SKILL.md", source: RESEND_SOURCE }),
      [START]: locked({ computedHash: startHash, skillPath: "packages/react-start/skills/react-start/SKILL.md", source: ROUTER_SOURCE }),
    },
  }
}

describe("installProblems", () => {
  it("has nothing to check before the skills are installed", () => {
    expect(
      installProblems({
        own: [],
        root: createContentDirectory({}),
        skills: { [RESEND]: locked({ skillPath: SKILL_FILE, source: RESEND_SOURCE }) },
      }),
    ).toStrictEqual([])
  })

  it("accepts skills installed one folder deep exactly as locked and linked by name", () => {
    const { root, skills } = installedRepository()

    expect(installProblems({ own: [], root, skills })).toStrictEqual([])
  })

  it("names a skill that is missing, edited, nested or not locked, and a link that is missing, wrong or extra", () => {
    const { root, skills } = installedRepository()
    writeFileSync(join(root, AGENTS_SKILLS, RESEND, SKILL_FILE), "---\ndescription: Edited.\n---\n")
    rmSync(join(root, AGENTS_SKILLS, START), { recursive: true })
    installSkill({ name: "tanstack/table-state", root })
    mkdirSync(join(root, AGENTS_SKILLS, ".staging"))
    unlinkSync(join(root, CLAUDE_SKILLS, START))
    mkdirSync(join(root, CLAUDE_SKILLS, START))
    unlinkSync(join(root, CLAUDE_SKILLS, RESEND))
    symlinkSync("../elsewhere", join(root, CLAUDE_SKILLS, RESEND))
    linkSkill({ name: "extra", root })

    expect(installProblems({ own: [], root, skills }).toSorted(codeUnitOrder)).toStrictEqual(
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

    expect(installProblems({ own: [], root, skills })).toStrictEqual([
      `${AGENTS_SKILLS}/notes.md is not in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`,
      `${CLAUDE_SKILLS}/${RESEND} does not link to ${AGENTS_SKILLS}/${RESEND}: run ${SKILLS_SYNC_COMMAND}`,
    ])

    rmSync(join(root, CLAUDE_SKILLS), { recursive: true })

    expect(installProblems({ own: [], root, skills })).toStrictEqual([
      `${AGENTS_SKILLS}/notes.md is not in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`,
      `${CLAUDE_SKILLS} is missing: run ${SKILLS_SYNC_COMMAND}`,
    ])
  })
})

describe("installProblems with own skills", () => {
  it("checks only the own skills' descriptions while no vendor skill is installed, as in CI", () => {
    const root = createContentDirectory({})
    installSkill({ name: OWN, root, text: "# No frontmatter\n" })

    expect(
      installProblems({ own: [OWN], root, skills: { [RESEND]: locked({ skillPath: SKILL_FILE, source: RESEND_SOURCE }) } }),
    ).toStrictEqual([`${AGENTS_SKILLS}/${OWN}/${SKILL_FILE} has no description, so agents cannot tell when to use it`])
  })

  it("leaves an own skill, its link and the ignore files alone beside the installed vendor skills", () => {
    const { root, skills } = installedRepository()
    installSkill({ name: OWN, root })
    linkSkill({ name: OWN, root })
    writeFileSync(join(root, AGENTS_SKILLS, IGNORE_FILE), vendorIgnore(skills))
    writeFileSync(join(root, CLAUDE_SKILLS, IGNORE_FILE), vendorIgnore(skills))

    expect(installProblems({ own: [OWN], root, skills })).toStrictEqual([])
  })
})

describe("ignoreFileProblems", () => {
  it("accepts ignore files that name exactly the locked skills and names a missing or stale one", () => {
    const { root, skills } = installedRepository()
    writeFileSync(join(root, AGENTS_SKILLS, IGNORE_FILE), vendorIgnore(skills))
    writeFileSync(join(root, CLAUDE_SKILLS, IGNORE_FILE), `/${RESEND}\n`)

    expect(ignoreFileProblems({ root, skills })).toStrictEqual([
      `${CLAUDE_SKILLS}/${IGNORE_FILE} must ignore exactly the skills in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`,
    ])

    rmSync(join(root, AGENTS_SKILLS, IGNORE_FILE))
    writeFileSync(join(root, CLAUDE_SKILLS, IGNORE_FILE), vendorIgnore(skills))

    expect(ignoreFileProblems({ root, skills })).toStrictEqual([
      `${AGENTS_SKILLS}/${IGNORE_FILE} must ignore exactly the skills in ${SKILLS_LOCK}: run ${SKILLS_SYNC_COMMAND}`,
    ])
  })
})

describe("descriptionProblems", () => {
  it("accepts descriptions that fit the listing budget together", () => {
    const root = createContentDirectory({})
    installSkill({ name: RESEND, root, text: `---\ndescription: ${"a".repeat(SKILL_DESCRIPTION_BUDGET)}\n---\n` })

    expect(descriptionProblems({ directory: join(root, AGENTS_SKILLS), names: [RESEND, START] })).toStrictEqual([])
  })

  it("leaves out the description of a skill that only a person starts", () => {
    const root = createContentDirectory({})
    installSkill({ name: RESEND, root, text: `---\ndescription: ${"a".repeat(SKILL_DESCRIPTION_BUDGET)}\n---\n` })
    installSkill({ name: OWN, root, text: "---\ndescription: b\ndisable-model-invocation: true\n---\n" })

    expect(descriptionProblems({ directory: join(root, AGENTS_SKILLS), names: [RESEND, OWN] })).toStrictEqual([])
  })

  it("names a skill without a description and descriptions that pass the budget together", () => {
    const root = createContentDirectory({})
    installSkill({ name: RESEND, root, text: `---\ndescription: ${"a".repeat(SKILL_DESCRIPTION_BUDGET)}\n---\n` })
    installSkill({ name: START, root, text: "# No frontmatter\n" })
    installSkill({ name: "table-state", root, text: "---\ndescription: b\n---\n" })

    expect(descriptionProblems({ directory: join(root, AGENTS_SKILLS), names: [RESEND, START, "table-state"] })).toStrictEqual([
      `${AGENTS_SKILLS}/${START}/${SKILL_FILE} has no description, so agents cannot tell when to use it`,
      `The skills' descriptions take ${SKILL_DESCRIPTION_BUDGET + 1} characters, more than the ${SKILL_DESCRIPTION_BUDGET} that fit in an agent's skill listing: drop skills from ${SKILLS_LOCK}`,
    ])
  })
})

describe("skillProblems", () => {
  it("checks the sources, the package versions and the installed skills of a repository", () => {
    const root = createSkillsRepository({
      dependencies: { resend: "^6.40.0" },
      recorded: { resend: "6.39.0" },
      resolved: { resend: "resend@6.40.0" },
      skills: { [RESEND]: locked({ skillPath: "skills/resend/SKILL.md", source: RESEND_SOURCE }) },
    })

    expect(skillProblems(root)).toContain(
      `${RESEND} is 6.40.0 in ${BUN_LOCK}, but the agent skills were last updated for 6.39.0: run ${SKILLS_UPDATE_COMMAND}`,
    )
    expect(skillProblems(root)).toContain(`${ROUTER_SOURCE} is in SKILL_SOURCES but no skill in ${SKILLS_LOCK} comes from it: remove it`)
  })
})

describe("checkSkills", () => {
  it("prints nothing and leaves the exit code alone when the skills match their lock", () => {
    const output = captureProgramOutput()
    const dependencies = Object.fromEntries(ALL_PACKAGES.map(({ name, spec }) => [name, spec]))
    const resolved = Object.fromEntries(ALL_PACKAGES.map(({ name, version }) => [name, `${name}@${version}`]))
    const skills = Object.fromEntries(Object.keys(SKILL_SOURCES).map((source) => [source, locked({ skillPath: SKILL_FILE, source })]))

    const ignore = vendorIgnore(skills)
    const files = { [`${AGENTS_SKILLS}/${IGNORE_FILE}`]: ignore, [`${CLAUDE_SKILLS}/${IGNORE_FILE}`]: ignore }

    checkSkills(createSkillsRepository({ dependencies, files, recorded: RECORDED, resolved, skills }))

    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("prints every problem of skills that drifted and fails", () => {
    const output = captureProgramOutput()
    const root = createSkillsRepository({ skills: { unknown: locked({ skillPath: SKILL_FILE, source: UNKNOWN_SOURCE }) } })

    checkSkills(root)

    expect(output.stderr()).toBe(`✗ The agent skills drifted from their lock:\n  ${skillProblems(root).join("\n  ")}\n`)
    expect(output.stderr()).toContain(`${UNKNOWN_SOURCE} is in ${SKILLS_LOCK} but not in SKILL_SOURCES`)
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
  })
})
