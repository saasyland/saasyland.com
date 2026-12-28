import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"

import {
  documentedDependencies,
  ownSkills,
  readRecordedVersions,
  readSkillsLock,
  skillPackageVersions,
  vendorIgnore,
  writeRecordedVersions,
} from "~/src/lib/dependencies/skills-lock"

import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

const RESEND = "resend"
const SDK = "@polar-sh/sdk"
const ZOD = "zod"
const SKILL = { commit: "063246e", computedHash: "a1", skillPath: "skills/resend/SKILL.md", source: "resend/resend-skills" }

const dependency = ({ name, version }: { readonly name: string; readonly version: string }): Dependencies["dependency"] => ({
  name,
  package: name,
  spec: `^${version}`,
  version,
})

const DEPENDENCIES = [
  dependency({ name: ZOD, version: "4.6.7" }),
  dependency({ name: SDK, version: "1.3.2" }),
  dependency({ name: RESEND, version: "6.39.0" }),
]

describe(readSkillsLock, () => {
  it("reads the locked skills", () => {
    expect(readSkillsLock(createSkillsRepository({ skills: { [RESEND]: SKILL } }))).toStrictEqual({ [RESEND]: SKILL })
  })
})

describe(ownSkills, () => {
  const OWN = "fix-bug"

  it("names each skill in .agents/skills that the lock does not hold", () => {
    const root = createSkillsRepository({
      files: {
        [`.agents/skills/${OWN}/SKILL.md`]: "# Fix a bug\n",
        [`.agents/skills/${OWN}/references/steps.md`]: "# Steps\n",
        [`.agents/skills/${RESEND}/SKILL.md`]: "# Resend\n",
      },
      skills: { [RESEND]: SKILL },
      tracked: true,
    })

    expect(ownSkills(root)).toStrictEqual([OWN])
  })

  it("finds none outside a git repository", () => {
    expect(ownSkills(createSkillsRepository({ files: { [`.agents/skills/${OWN}/SKILL.md`]: "# Fix a bug\n" } }))).toStrictEqual([])
  })
})

describe(vendorIgnore, () => {
  it("ignores every locked skill by its folder, in order", () => {
    expect(vendorIgnore({ [RESEND]: SKILL, [SDK]: SKILL, [ZOD]: SKILL })).toBe(`/${SDK}\n/${RESEND}\n/${ZOD}\n`)
  })
})

describe(documentedDependencies, () => {
  it("picks the dependencies that match a package name or a scope", () => {
    expect(documentedDependencies({ dependencies: DEPENDENCIES, patterns: [RESEND] })).toStrictEqual([
      dependency({ name: RESEND, version: "6.39.0" }),
    ])
    expect(documentedDependencies({ dependencies: DEPENDENCIES, patterns: ["@polar-sh/*"] })).toStrictEqual([
      dependency({ name: SDK, version: "1.3.2" }),
    ])
    expect(
      documentedDependencies({
        dependencies: [dependency({ name: "@polar-sh-fork/sdk", version: "1.0.0" }), dependency({ name: "polar", version: "1.0.0" })],
        patterns: ["@polar-sh/*"],
      }),
    ).toStrictEqual([])
    expect(
      documentedDependencies({ dependencies: [dependency({ name: "react-email", version: "5.0.0" })], patterns: [RESEND] }),
    ).toStrictEqual([])
  })
})

describe(skillPackageVersions, () => {
  it("names the version of every dependency a skill source documents, sorted by name", () => {
    expect(skillPackageVersions(DEPENDENCIES)).toStrictEqual({ [RESEND]: "6.39.0", [SDK]: "1.3.2" })
    expect(Object.keys(skillPackageVersions(DEPENDENCIES))).toStrictEqual([SDK, RESEND])
  })
})

describe("recorded versions", () => {
  it("reads nothing when no version was recorded yet", () => {
    expect(readRecordedVersions(createSkillsRepository({}))).toStrictEqual({})
  })

  it("writes the versions as formatted JSON and reads them back", () => {
    const root = createSkillsRepository({})
    writeRecordedVersions({ root, versions: { [RESEND]: "6.39.0" } })

    expect(readFileSync(join(root, SKILLS.PACKAGES_FILE), "utf8")).toBe('{\n  "resend": "6.39.0"\n}\n')
    expect(readRecordedVersions(root)).toStrictEqual({ [RESEND]: "6.39.0" })
  })
})
