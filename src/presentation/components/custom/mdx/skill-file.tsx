import { type JSX, use } from "react"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"

import { loadSkillFile } from "~/src/lib/docs/skill-files"

import { InlineCode } from "~/src/presentation/components/custom/mdx/inline-code"

export const SkillFile = ({ name }: { readonly name: string }): JSX.Element => {
  const source = use(loadSkillFile(name))

  return (
    <details className="my-6 rounded-lg border border-fd-border">
      <summary className="cursor-pointer px-4 py-3">
        <InlineCode>{`${AGENT_FILES.AGENTS.SKILLS}/${name}/${AGENT_FILES.SKILL.FILE}`}</InlineCode>
      </summary>
      <pre className="m-0 border-t border-fd-border p-4 text-spec wrap-break-word whitespace-pre-wrap">
        <code>{source}</code>
      </pre>
    </details>
  )
}
