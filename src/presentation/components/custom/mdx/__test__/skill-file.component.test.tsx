import { Suspense } from "react"

import { act, render, screen } from "@testing-library/react"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { loadSkillFiles } from "~/src/lib/skill-files"

import { SkillFile } from "~/src/presentation/components/custom/mdx/skill-file"

const SKILL = "write-skill"
const SKILL_PATH = `.agents/skills/${SKILL}/SKILL.md`

const renderSkill = async (name: string): Promise<void> => {
  await act(async () => {
    render(
      <Suspense>
        <SkillFile name={name} />
      </Suspense>,
    )
    await loadSkillFiles()
  })
}

describe("SkillFile", () => {
  it("prints an own skill's file under its path, once the skill files have loaded", async () => {
    await renderSkill(SKILL)

    expect(screen.getByRole("group").querySelector("summary")?.textContent).toBe(SKILL_PATH)
    expect(screen.getByRole("group").querySelector("pre")?.textContent).toBe(readFileSync(SKILL_PATH, "utf8"))
  })

  it("prints an empty file for a name that no own skill has", async () => {
    await renderSkill("missing-skill")

    expect(screen.getByRole("group").querySelector("pre")?.textContent).toBe("")
  })
})
