import { readFileSync } from "node:fs"
import { expect, it } from "vite-plus/test"

import { AGENTS_SKILLS, SKILL_FILE } from "~/src/platform/toolchain/skills"

import { loadSkillFiles } from "~/src/lib/skill-files"

const SKILL = "write-skill"

it("loads the text of every own skill once, by the skill's name", async () => {
  const loading = loadSkillFiles()

  expect(loadSkillFiles()).toBe(loading)

  const files = await loading

  expect(files[SKILL]).toBe(readFileSync(`${AGENTS_SKILLS}/${SKILL}/${SKILL_FILE}`, "utf8"))
})
