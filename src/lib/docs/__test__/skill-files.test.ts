import { readFileSync } from "node:fs"
import { expect, it } from "vite-plus/test"

import { AGENTS_SKILLS, SKILL_FILE } from "~/src/modules/_core/constants/agent-files"

import { loadSkillFile } from "~/src/lib/docs/skill-files"

const SKILL = "write-skill"

it("loads the text of an own skill once", async () => {
  const loading = loadSkillFile(SKILL)

  expect(loadSkillFile(SKILL)).toBe(loading)
  await expect(loading).resolves.toBe(readFileSync(`${AGENTS_SKILLS}/${SKILL}/${SKILL_FILE}`, "utf8"))
})
