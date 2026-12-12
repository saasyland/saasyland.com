import { render, screen } from "@testing-library/react"
import { ownSkills } from "virtual:repository-tables"
import { describe, expect, it } from "vite-plus/test"

import { SkillChecks, SkillFile } from "~/src/presentation/components/custom/skill-file"

const [skill] = ownSkills

describe("SkillChecks", () => {
  it("lists every check that the skill names under Enforced by", () => {
    expect(skill).toBeDefined()
    render(<SkillChecks name={skill?.name ?? ""} />)

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual(skill?.enforcedBy)
  })

  it("lists nothing for a name that no skill has", () => {
    render(<SkillChecks name="no-such-skill" />)

    expect(screen.queryAllByRole("listitem")).toStrictEqual([])
  })
})

describe("SkillFile", () => {
  it("shows the skill's path and, once opened, its whole SKILL.md", () => {
    const { container } = render(<SkillFile name={skill?.name ?? ""} />)

    expect(container.querySelector("summary")?.textContent).toBe(`.agents/skills/${skill?.name ?? ""}/SKILL.md`)
    expect(container.querySelector("pre")?.textContent).toBe(skill?.source)
  })

  it("shows an empty file for a name that no skill has", () => {
    const { container } = render(<SkillFile name="no-such-skill" />)

    expect(container.querySelector("pre")?.textContent).toBe("")
  })
})
