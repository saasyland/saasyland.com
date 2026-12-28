import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"

import { loadSkillFile } from "~/src/lib/docs/skill-files"

const SKILL = "write-skill"

describe(loadSkillFile, () => {
  it("loads the text of an own skill once", async () => {
    const loading = loadSkillFile(SKILL)

    expect(loadSkillFile(SKILL)).toBe(loading)
    await expect(loading).resolves.toBe(readFileSync(`${AGENT_FILES.AGENTS.SKILLS}/${SKILL}/${AGENT_FILES.SKILL.FILE}`, "utf8"))
  })
})
