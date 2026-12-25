import { readFileSync } from "node:fs"
import { expect, it } from "vite-plus/test"

import { AGENTS_SKILLS, SKILL_FILE } from "~/src/platform/toolchain/skills"

import { loadSkillFile } from "~/src/lib/skill-files"

const SKILL = "write-skill"

it("loads the text of an own skill once", async () => {
  const loading = loadSkillFile(SKILL)

  expect(loadSkillFile(SKILL)).toBe(loading)
  await expect(loading).resolves.toBe(readFileSync(`${AGENTS_SKILLS}/${SKILL}/${SKILL_FILE}`, "utf8"))
})
