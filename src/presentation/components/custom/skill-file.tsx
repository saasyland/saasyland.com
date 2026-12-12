import type { JSX } from "react"

import { ownSkills } from "virtual:repository-tables"

import { InlineCode } from "~/src/presentation/components/custom/inline-code"

const SKILLS_DIRECTORY = ".agents/skills"
const SKILL_FILE = "SKILL.md"

const skillNamed = (name: string) => ownSkills.find((skill) => skill.name === name)

export const SkillChecks = ({ name }: { readonly name: string }): JSX.Element => (
  <ul>
    {(skillNamed(name)?.enforcedBy ?? []).map((check) => (
      <li key={check}>
        <InlineCode>{check}</InlineCode>
      </li>
    ))}
  </ul>
)

export const SkillFile = ({ name }: { readonly name: string }): JSX.Element => (
  <details className="my-6 rounded-lg border border-fd-border">
    <summary className="cursor-pointer px-4 py-3">
      <InlineCode>{`${SKILLS_DIRECTORY}/${name}/${SKILL_FILE}`}</InlineCode>
    </summary>
    <pre className="m-0 border-t border-fd-border p-4 text-spec break-words whitespace-pre-wrap">
      <code>{skillNamed(name)?.source ?? ""}</code>
    </pre>
  </details>
)
